import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { z } from 'zod';
import { db, uid, nowIso, withTransaction } from '../db/database.ts';
import {
  isAssignedCreator,
  isAssignedMentor,
  isEnrolledTrainee,
  requireAuth,
  requireRole,
  type AuthRequest,
} from '../middleware/auth.ts';
import {
  classifyIssueSeverity,
  computeIssueStatusBreakdown,
  evaluateIssueResolution,
  generateCertificateHash,
  getReaddressalGateInfo,
  getSlaHoursForSeverity,
  READDRESSAL_WAIT_HOURS,
  sanitizeSafeHttpUrl,
} from '../services/domainLogic.ts';
import {
  createNotification,
  getSlaConfig,
  notifyCourseCreators,
  notifyCourseMentors,
  notifyEnrolledTrainees,
  recalculateIssueSeverityAndSla,
  runSlaEscalationCheck,
} from '../services/notifications.ts';

const router = Router();

const uploadBase = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(process.cwd(), 'storage', 'uploads');
const certUploadDir = path.join(uploadBase, 'certificates');
fs.mkdirSync(certUploadDir, { recursive: true });

const ALLOWED_CERT_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg']);
const certUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, certUploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
      const safeExt = ['.pdf', '.png', '.jpg', '.jpeg'].includes(ext) ? ext : '.pdf';
      cb(null, `ext_${Date.now()}_${Math.random().toString(36).slice(2, 10)}${safeExt}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_CERT_MIME.has(file.mimetype)) {
      cb(new Error('Only PDF, PNG, or JPEG certificate files are permitted (max 5 MB).'));
      return;
    }
    cb(null, true);
  },
});

// ========================
// COMMUNICATION: MEETINGS & ANNOUNCEMENTS (Section 15)
// ========================
function enrichMeeting(row: Record<string, unknown>, nowMs: number) {
  const scheduledMs = new Date(String(row.scheduled_at)).getTime();
  const durationMinutes = Number(row.duration_minutes) > 0 ? Number(row.duration_minutes) : 60;
  const endMs = Number.isFinite(scheduledMs) ? scheduledMs + durationMinutes * 60 * 1000 : 0;
  const status = String(row.status || 'SCHEDULED').toUpperCase();
  let sessionState: 'LIVE_NOW' | 'UPCOMING' | 'PAST' | 'CANCELLED' = 'UPCOMING';
  if (status === 'CANCELLED') {
    sessionState = 'CANCELLED';
  } else if (Number.isFinite(scheduledMs)) {
    // Allow joining from 15 minutes before start until end time
    if (nowMs >= scheduledMs - 15 * 60 * 1000 && nowMs <= endMs) {
      sessionState = 'LIVE_NOW';
    } else if (nowMs > endMs) {
      sessionState = 'PAST';
    } else {
      sessionState = 'UPCOMING';
    }
  }
  return {
    ...row,
    duration_minutes: durationMinutes,
    platform: String(row.platform || 'Video Meeting'),
    status,
    end_at: Number.isFinite(endMs) && endMs > 0 ? new Date(endMs).toISOString() : null,
    sessionState,
    canJoin: sessionState === 'LIVE_NOW' || sessionState === 'UPCOMING',
  };
}

// Trainee-wide Live Classes across ALL enrolled courses
router.get('/meetings/mine', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const nowMs = Date.now();
  const rows = db.prepare(`
    SELECT m.*, u.full_name AS host_name, c.code AS course_code, c.title AS course_title
    FROM meetings m
    JOIN enrollments e ON e.course_id = m.course_id AND e.trainee_id = ?
    JOIN courses c ON c.id = m.course_id
    JOIN users u ON u.id = m.host_id
    ORDER BY m.scheduled_at ASC
  `).all(req.user!.id) as Array<Record<string, unknown>>;
  const meetings = rows.map((r) => enrichMeeting(r, nowMs));
  res.json({ meetings });
});

router.get('/courses/:id/meetings', requireAuth, (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  const ok =
    (req.user!.role === 'TRAINEE' && isEnrolledTrainee(req.user!.id, courseId)) ||
    (req.user!.role === 'COURSE_CREATOR' && isAssignedCreator(req.user!.id, courseId)) ||
    (req.user!.role === 'COURSE_MENTOR' && isAssignedMentor(req.user!.id, courseId));

  if (!ok) {
    res.status(403).json({ error: 'Not authorized to view live classes for this course.' });
    return;
  }

  const nowMs = Date.now();
  const rows = db.prepare(`
    SELECT m.*, u.full_name AS host_name, c.code AS course_code, c.title AS course_title
    FROM meetings m
    JOIN courses c ON c.id = m.course_id
    JOIN users u ON u.id = m.host_id
    WHERE m.course_id = ?
    ORDER BY m.scheduled_at ASC
  `).all(courseId) as Array<Record<string, unknown>>;
  res.json({ meetings: rows.map((r) => enrichMeeting(r, nowMs)) });
});

const meetingSchema = z.object({
  title: z.string().min(3).max(160),
  meetingType: z.enum(['INDIVIDUAL', 'GROUP', 'DOUBT_SESSION']).default('GROUP'),
  scheduledAt: z.string().min(5),
  durationMinutes: z.number().int().min(15).max(480).default(60),
  platform: z.string().min(2).max(60).default('Google Meet'),
  linkUrl: z.string().url('Provide a valid HTTP/HTTPS meeting link.'),
  notes: z.string().max(1000).optional().default(''),
});

router.post('/courses/:id/meetings', requireAuth, requireRole('COURSE_MENTOR', 'COURSE_CREATOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  const ok = req.user!.role === 'COURSE_CREATOR' ? isAssignedCreator(req.user!.id, courseId) : isAssignedMentor(req.user!.id, courseId);
  if (!ok) {
    res.status(403).json({ error: 'Not assigned to this course.' });
    return;
  }
  const parsed = meetingSchema.safeParse({
    ...req.body,
    durationMinutes: req.body?.durationMinutes !== undefined ? Number(req.body.durationMinutes) : 60,
  });
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid class title, date/time, duration, platform, and meeting link.' });
    return;
  }
  const safeUrl = sanitizeSafeHttpUrl(parsed.data.linkUrl);
  if (!safeUrl) {
    res.status(400).json({ error: 'Only HTTP/HTTPS meeting links are permitted.' });
    return;
  }
  const parsedDate = new Date(parsed.data.scheduledAt);
  if (Number.isNaN(parsedDate.getTime())) {
    res.status(400).json({ error: 'Invalid scheduled date and time.' });
    return;
  }
  const id = uid('mtg');
  const isoDate = parsedDate.toISOString();
  db.prepare(`
    INSERT INTO meetings (id, course_id, host_id, title, meeting_type, scheduled_at, duration_minutes, platform, status, link_url, notes, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SCHEDULED', ?, ?, ?)
  `).run(
    id,
    courseId,
    req.user!.id,
    parsed.data.title.trim(),
    parsed.data.meetingType,
    isoDate,
    parsed.data.durationMinutes,
    parsed.data.platform.trim(),
    safeUrl,
    parsed.data.notes.trim(),
    nowIso()
  );
  notifyEnrolledTrainees(
    courseId,
    `Live Class Scheduled: ${parsed.data.title.trim()}`,
    `${parsed.data.platform.trim()} session scheduled for ${parsedDate.toLocaleString()} (${parsed.data.durationMinutes} min).`,
    'MEETING',
    `/trainee/live-classes`
  );
  res.status(201).json({ id });
});

router.patch('/courses/:id/meetings/:meetingId', requireAuth, requireRole('COURSE_MENTOR', 'COURSE_CREATOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  const meetingId = String(req.params.meetingId);
  const ok = req.user!.role === 'COURSE_CREATOR' ? isAssignedCreator(req.user!.id, courseId) : isAssignedMentor(req.user!.id, courseId);
  if (!ok) {
    res.status(403).json({ error: 'Not assigned to this course.' });
    return;
  }
  const existing = db.prepare(`SELECT * FROM meetings WHERE id = ? AND course_id = ?`).get(meetingId, courseId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Live class not found.' });
    return;
  }
  const parsed = meetingSchema.partial().extend({
    status: z.enum(['SCHEDULED', 'CANCELLED']).optional(),
  }).safeParse({
    ...req.body,
    durationMinutes: req.body?.durationMinutes !== undefined ? Number(req.body.durationMinutes) : undefined,
  });
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid live class update payload.' });
    return;
  }
  let nextLink = existing.link_url ? String(existing.link_url) : null;
  if (parsed.data.linkUrl !== undefined) {
    const safeUrl = sanitizeSafeHttpUrl(parsed.data.linkUrl);
    if (!safeUrl) {
      res.status(400).json({ error: 'Only HTTP/HTTPS meeting links are permitted.' });
      return;
    }
    nextLink = safeUrl;
  }
  let nextScheduledAt = String(existing.scheduled_at);
  if (parsed.data.scheduledAt !== undefined) {
    const dt = new Date(parsed.data.scheduledAt);
    if (Number.isNaN(dt.getTime())) {
      res.status(400).json({ error: 'Invalid scheduled date and time.' });
      return;
    }
    nextScheduledAt = dt.toISOString();
  }
  const nextTitle = parsed.data.title !== undefined ? parsed.data.title.trim() : String(existing.title);
  const nextType = parsed.data.meetingType ?? String(existing.meeting_type);
  const nextDuration = parsed.data.durationMinutes ?? Number(existing.duration_minutes || 60);
  const nextPlatform = parsed.data.platform !== undefined ? parsed.data.platform.trim() : String(existing.platform || 'Video Meeting');
  const nextNotes = parsed.data.notes !== undefined ? parsed.data.notes.trim() : String(existing.notes || '');
  const nextStatus = parsed.data.status ?? String(existing.status || 'SCHEDULED');

  db.prepare(`
    UPDATE meetings
    SET title = ?, meeting_type = ?, scheduled_at = ?, duration_minutes = ?, platform = ?, status = ?, link_url = ?, notes = ?, updated_at = ?
    WHERE id = ? AND course_id = ?
  `).run(nextTitle, nextType, nextScheduledAt, nextDuration, nextPlatform, nextStatus, nextLink, nextNotes, nowIso(), meetingId, courseId);

  if (nextStatus === 'CANCELLED' && String(existing.status) !== 'CANCELLED') {
    notifyEnrolledTrainees(courseId, `Live Class Cancelled: ${nextTitle}`, `This scheduled session has been cancelled by the instructor.`, 'MEETING', `/trainee/live-classes`);
  } else {
    notifyEnrolledTrainees(courseId, `Live Class Updated: ${nextTitle}`, `${nextPlatform} session updated (${new Date(nextScheduledAt).toLocaleString()}).`, 'MEETING', `/trainee/live-classes`);
  }
  res.json({ ok: true, status: nextStatus });
});

router.delete('/courses/:id/meetings/:meetingId', requireAuth, requireRole('COURSE_MENTOR', 'COURSE_CREATOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  const meetingId = String(req.params.meetingId);
  const ok = req.user!.role === 'COURSE_CREATOR' ? isAssignedCreator(req.user!.id, courseId) : isAssignedMentor(req.user!.id, courseId);
  if (!ok) {
    res.status(403).json({ error: 'Not assigned to this course.' });
    return;
  }
  const existing = db.prepare(`SELECT id, title, status FROM meetings WHERE id = ? AND course_id = ?`).get(meetingId, courseId) as { id: string; title: string; status: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Live class not found.' });
    return;
  }
  db.prepare(`UPDATE meetings SET status = 'CANCELLED', updated_at = ? WHERE id = ? AND course_id = ?`).run(nowIso(), meetingId, courseId);
  if (existing.status !== 'CANCELLED') {
    notifyEnrolledTrainees(courseId, `Live Class Cancelled: ${existing.title}`, `This scheduled session has been cancelled by the instructor.`, 'MEETING', `/trainee/live-classes`);
  }
  res.json({ ok: true, status: 'CANCELLED' });
});


router.get('/courses/:id/announcements', requireAuth, (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  const isEnrolled = req.user!.role === 'TRAINEE' && isEnrolledTrainee(req.user!.id, courseId);
  const isCreator = req.user!.role === 'COURSE_CREATOR' && isAssignedCreator(req.user!.id, courseId);
  const isMentor = req.user!.role === 'COURSE_MENTOR' && isAssignedMentor(req.user!.id, courseId);

  if (!isEnrolled && !isCreator && !isMentor) {
    res.status(403).json({ error: 'Not authorized to view announcements for this course.' });
    return;
  }

  // Strictly enforce Mentors Only vs Everyone on backend!
  // Per Section 15:
  //   Mentors Only: Visible ONLY to Mentors assigned to that course.
  //   Everyone: Visible to enrolled trainees, assigned Mentors, and the Course Creator.
  const query = isMentor
    ? `SELECT a.*, u.full_name AS author_name, u.role AS author_role FROM announcements a JOIN users u ON u.id = a.author_id WHERE a.course_id = ? ORDER BY a.created_at DESC`
    : `SELECT a.*, u.full_name AS author_name, u.role AS author_role FROM announcements a JOIN users u ON u.id = a.author_id WHERE a.course_id = ? AND a.visibility = 'EVERYONE' ORDER BY a.created_at DESC`;

  const announcements = db.prepare(query).all(courseId);
  res.json({ announcements });
});

router.post('/courses/:id/announcements', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  const ok = req.user!.role === 'COURSE_CREATOR' ? isAssignedCreator(req.user!.id, courseId) : isAssignedMentor(req.user!.id, courseId);
  if (!ok) {
    res.status(403).json({ error: 'Not assigned to this course.' });
    return;
  }
  const parsed = z.object({
    title: z.string().min(3).max(160),
    body: z.string().min(5).max(2000),
    visibility: z.enum(['MENTORS_ONLY', 'EVERYONE']),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide title, body, and visibility.' });
    return;
  }
  const id = uid('ann');
  db.prepare(`INSERT INTO announcements (id, course_id, author_id, title, body, visibility, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    id, courseId, req.user!.id, parsed.data.title.trim(), parsed.data.body.trim(), parsed.data.visibility, nowIso()
  );

  if (parsed.data.visibility === 'MENTORS_ONLY') {
    notifyCourseMentors(courseId, `Mentor Notice: ${parsed.data.title}`, parsed.data.body.slice(0, 120), 'ANNOUNCEMENT', `/mentor/course/${courseId}`);
  } else {
    notifyEnrolledTrainees(courseId, `Announcement: ${parsed.data.title}`, parsed.data.body.slice(0, 120), 'ANNOUNCEMENT', `/trainee/course/${courseId}`);
    notifyCourseMentors(courseId, `Announcement: ${parsed.data.title}`, parsed.data.body.slice(0, 120), 'ANNOUNCEMENT', `/mentor/course/${courseId}`);
  }
  res.status(201).json({ id });
});

// ========================
// ISSUE REPORTING, VOTING, SLA & ANALYTICS (Section 16)
// ========================
router.post('/issues/report', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const parsed = z.object({
    courseId: z.string().min(1),
    contentType: z.enum(['VIDEO', 'STUDY_MATERIAL', 'EXERCISE', 'TEST', 'QUESTION', 'SIMULATION']),
    contentId: z.string().min(1),
    contentTitle: z.string().min(1).max(200),
    category: z.string().min(2).max(80),
    comment: z.string().max(1500).default(''),
  }).safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid issue report payload.' });
    return;
  }
  if (!isEnrolledTrainee(req.user!.id, parsed.data.courseId)) {
    res.status(403).json({ error: 'You must be enrolled in this course to report content issues.' });
    return;
  }
  // Misinformation MUST include a comment!
  if (parsed.data.category.toLowerCase().includes('misinformation') && parsed.data.comment.trim().length < 5) {
    res.status(400).json({ error: 'A comment explaining the inaccuracy is required for Misinformation reports.' });
    return;
  }

  const ts = nowIso();
  const cfg = getSlaConfig();
  let issueId = '';

  withTransaction(() => {
    const existing = db
      .prepare(`SELECT id FROM issues WHERE course_id = ? AND content_type = ? AND content_id = ? AND category = ?`)
      .get(parsed.data.courseId, parsed.data.contentType, parsed.data.contentId, parsed.data.category) as { id: string } | undefined;

    if (existing) {
      issueId = existing.id;
    } else {
      issueId = uid('iss');
      const sev = classifyIssueSeverity(1, cfg.threshold_x, cfg.threshold_y, cfg.threshold_z);
      const dueAt = new Date(Date.now() + getSlaHoursForSeverity(sev, cfg) * 3600 * 1000).toISOString();
      db.prepare(`
        INSERT INTO issues (id, course_id, content_type, content_id, content_title, category, status, severity, sla_due_at, escalated, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'OPEN', ?, ?, 0, ?, ?)
      `).run(issueId, parsed.data.courseId, parsed.data.contentType, parsed.data.contentId, parsed.data.contentTitle.trim(), parsed.data.category.trim(), sev, dueAt, ts, ts);
    }

    db.prepare(`INSERT OR REPLACE INTO issue_reports (id, issue_id, reporter_id, comment, created_at) VALUES (?, ?, ?, ?, ?)`).run(
      uid('ir'), issueId, req.user!.id, parsed.data.comment.trim(), ts
    );
    recalculateIssueSeverityAndSla(issueId);
  });

  notifyCourseMentors(parsed.data.courseId, `Issue Reported: ${parsed.data.contentTitle}`, `Category: ${parsed.data.category}`, 'ISSUE_REPORTED', '/mentor/issues');
  notifyCourseCreators(parsed.data.courseId, `Issue Reported: ${parsed.data.contentTitle}`, `Category: ${parsed.data.category}`, 'ISSUE_REPORTED', '/creator/issues');

  res.status(201).json({ id: issueId });
});

router.get('/issues', requireAuth, (req: AuthRequest, res) => {
  runSlaEscalationCheck();
  const cfg = getSlaConfig();
  const role = req.user!.role;
  let rows: Array<Record<string, unknown>> = [];

  if (role === 'ADMIN') {
    rows = db.prepare(`
      SELECT i.*, c.code AS course_code, c.title AS course_title
      FROM issues i JOIN courses c ON c.id = i.course_id
      ORDER BY i.escalated DESC, i.sla_due_at ASC
    `).all() as Array<Record<string, unknown>>;
  } else if (role === 'COURSE_CREATOR') {
    rows = db.prepare(`
      SELECT i.*, c.code AS course_code, c.title AS course_title
      FROM issues i
      JOIN courses c ON c.id = i.course_id
      JOIN course_creator_assignments cca ON cca.course_id = c.id
      WHERE cca.creator_id = ?
      ORDER BY i.sla_due_at ASC
    `).all(req.user!.id) as Array<Record<string, unknown>>;
  } else if (role === 'COURSE_MENTOR') {
    rows = db.prepare(`
      SELECT i.*, c.code AS course_code, c.title AS course_title
      FROM issues i
      JOIN courses c ON c.id = i.course_id
      JOIN course_mentor_assignments cma ON cma.course_id = c.id
      WHERE cma.mentor_id = ?
      ORDER BY i.sla_due_at ASC
    `).all(req.user!.id) as Array<Record<string, unknown>>;
  } else if (role === 'TRAINEE') {
    rows = db.prepare(`
      SELECT DISTINCT i.*, c.code AS course_code, c.title AS course_title
      FROM issues i
      JOIN courses c ON c.id = i.course_id
      JOIN issue_reports ir ON ir.issue_id = i.id
      WHERE ir.reporter_id = ?
      ORDER BY i.updated_at DESC
    `).all(req.user!.id) as Array<Record<string, unknown>>;
  }

  const nowMs = Date.now();
  const enriched = rows.map((issue) => {
    const id = String(issue.id);
    const reports = db.prepare(`SELECT ir.id, ir.reporter_id, ir.comment, ir.created_at, u.full_name AS reporter_name FROM issue_reports ir JOIN users u ON u.id = ir.reporter_id WHERE ir.issue_id = ? ORDER BY ir.created_at ASC`).all(id) as Array<Record<string, unknown>>;
    const actions = db.prepare(`SELECT ca.*, u.full_name AS actor_name FROM corrective_actions ca JOIN users u ON u.id = ca.actor_id WHERE ca.issue_id = ? ORDER BY ca.created_at DESC`).all(id);
    const votes = db.prepare(`SELECT * FROM issue_votes WHERE issue_id = ?`).all(id) as Array<{ reporter_id: string; vote_yes: number }>;

    const N = reports.length;
    const Y = votes.filter((v) => v.vote_yes === 1).length;
    const R = votes.length;
    const slaRemainingMs = new Date(String(issue.sla_due_at)).getTime() - nowMs;
    const myVote = votes.find((v) => v.reporter_id === req.user!.id);
    const isReporter = reports.some((r) => r.reporter_id === req.user!.id);

    const gate = getReaddressalGateInfo(String(issue.created_at), nowMs, READDRESSAL_WAIT_HOURS);

    return {
      ...issue,
      status: String(issue.status),
      reportCount: N,
      yesVotes: Y,
      totalResponses: R,
      actionCount: actions.length,
      requiredYesPercent: cfg.required_yes_percent,
      minResponsePercent: cfg.min_response_percent,
      slaRemainingHours: Math.round((slaRemainingMs / 3600000) * 10) / 10,
      isOverdue: issue.status !== 'RESOLVED' && slaRemainingMs < 0,
      isOriginalReporter: isReporter,
      myVote: myVote ? Boolean(myVote.vote_yes) : null,
      readdressalElapsedHours: gate.elapsedHours,
      readdressalRemainingHours: gate.remainingHours,
      readdressalUnlocked: gate.readdressalUnlocked,
      readdressalEligibleAt: gate.readdressalEligibleAt,
      readdressalWaitHours: READDRESSAL_WAIT_HOURS,
      reports,
      actions,
    };
  });

  const statusBreakdown = computeIssueStatusBreakdown(
    enriched.map((i) => ({ status: String(i.status), actionCount: Number(i.actionCount) }))
  );

  res.json({ issues: enriched, config: cfg, statusBreakdown });
});

router.post('/issues/:id/action', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const issueId = String(req.params.id);
  const issue = db.prepare(`SELECT * FROM issues WHERE id = ?`).get(issueId) as { id: string; course_id: string; content_title: string } | undefined;
  if (!issue) {
    res.status(404).json({ error: 'Issue not found.' });
    return;
  }
  const ok = req.user!.role === 'COURSE_CREATOR' ? isAssignedCreator(req.user!.id, issue.course_id) : isAssignedMentor(req.user!.id, issue.course_id);
  if (!ok) {
    res.status(403).json({ error: 'Not assigned to this course.' });
    return;
  }
  const description = String(req.body?.description || '').trim();

  const ts = nowIso();
  withTransaction(() => {
    db.prepare(`INSERT INTO corrective_actions (id, issue_id, actor_id, description, created_at) VALUES (?, ?, ?, ?, ?)`).run(
      uid('ca'), issueId, req.user!.id, description, ts
    );
    // Clear prior votes when a new corrective action round starts
    db.prepare(`DELETE FROM issue_votes WHERE issue_id = ?`).run(issueId);
    db.prepare(`UPDATE issues SET status = 'WAITING_FOR_RESPONSES', updated_at = ? WHERE id = ?`).run(ts, issueId);

    const reporters = db.prepare(`SELECT reporter_id FROM issue_reports WHERE issue_id = ?`).all(issueId) as Array<{ reporter_id: string }>;
    for (const rep of reporters) {
      createNotification({
        userId: rep.reporter_id,
        title: `Action Taken: ${issue.content_title}`,
        message: 'A trainer recorded a corrective action. Please vote Yes or No to verify resolution.',
        type: 'ISSUE_ACTION',
        linkUrl: '/trainee/issues',
      });
    }
  });

  res.json({ ok: true, status: 'WAITING_FOR_RESPONSES' });
});

router.post('/issues/:id/vote', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const issueId = String(req.params.id);
  const issue = db.prepare(`SELECT * FROM issues WHERE id = ?`).get(issueId) as { id: string; status: string; created_at: string } | undefined;
  if (!issue) {
    res.status(404).json({ error: 'Issue not found.' });
    return;
  }
  const isReporter = db.prepare(`SELECT 1 FROM issue_reports WHERE issue_id = ? AND reporter_id = ?`).get(issueId, req.user!.id);
  if (!isReporter) {
    res.status(403).json({ error: 'Only original reporters may vote on issue resolution.' });
    return;
  }
  if (typeof req.body?.voteYes !== 'boolean') {
    res.status(400).json({ error: 'Vote must be boolean voteYes.' });
    return;
  }

  const cfg = getSlaConfig();
  const nowMs = Date.now();
  const ts = new Date(nowMs).toISOString();
  db.prepare(`INSERT OR REPLACE INTO issue_votes (id, issue_id, reporter_id, vote_yes, voted_at) VALUES (?, ?, ?, ?, ?)`).run(
    uid('iv'), issueId, req.user!.id, req.body.voteYes ? 1 : 0, ts
  );

  const N = (db.prepare(`SELECT COUNT(*) AS cnt FROM issue_reports WHERE issue_id = ?`).get(issueId) as { cnt: number }).cnt;
  const Y = (db.prepare(`SELECT COUNT(*) AS cnt FROM issue_votes WHERE issue_id = ? AND vote_yes = 1`).get(issueId) as { cnt: number }).cnt;
  const R = (db.prepare(`SELECT COUNT(*) AS cnt FROM issue_votes WHERE issue_id = ?`).get(issueId) as { cnt: number }).cnt;

  // Enforce 24-hour minimum elapsed time from original issue.created_at before READDRESSAL_REQUIRED.
  const gate = getReaddressalGateInfo(issue.created_at, nowMs, READDRESSAL_WAIT_HOURS);
  const wouldEnterReaddressalWithoutWait =
    evaluateIssueResolution(N, Y, R, cfg.required_yes_percent, cfg.min_response_percent, READDRESSAL_WAIT_HOURS, READDRESSAL_WAIT_HOURS) === 'READDRESSAL_REQUIRED';
  const nextStatus = evaluateIssueResolution(
    N,
    Y,
    R,
    cfg.required_yes_percent,
    cfg.min_response_percent,
    gate.elapsedHours,
    READDRESSAL_WAIT_HOURS
  );
  const readdressalBlockedBy24h = wouldEnterReaddressalWithoutWait && !gate.readdressalUnlocked && nextStatus !== 'RESOLVED';

  db.prepare(`UPDATE issues SET status = ?, updated_at = ? WHERE id = ?`).run(nextStatus, ts, issueId);

  res.json({
    ok: true,
    status: nextStatus,
    N,
    Y,
    R,
    requiredYesPercent: cfg.required_yes_percent,
    minResponsePercent: cfg.min_response_percent,
    readdressalUnlocked: gate.readdressalUnlocked,
    readdressalRemainingHours: gate.remainingHours,
    readdressalEligibleAt: gate.readdressalEligibleAt,
    readdressalBlockedBy24h,
  });
});

// Issue Status Dashboard Analytics (Section 16 — objective separate metrics, NO composite quality score)
router.get('/issues/analytics', requireAuth, requireRole('ADMIN', 'COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const issues = db.prepare(`SELECT i.*, c.code AS course_code, c.title AS course_title FROM issues i JOIN courses c ON c.id = i.course_id`).all() as Array<{
    id: string;
    course_id: string;
    course_code: string;
    course_title: string;
    status: string;
    severity: string;
    created_at: string;
  }>;

  const actionSet = new Set(
    (db.prepare(`SELECT DISTINCT issue_id FROM corrective_actions`).all() as Array<{ issue_id: string }>).map((a) => a.issue_id)
  );

  const summarize = (list: typeof issues) => {
    const total = list.length;
    const resolved = list.filter((i) => i.status === 'RESOLVED').length;
    const readdressal = list.filter((i) => i.status === 'READDRESSAL_REQUIRED').length;
    const unresolved = total - resolved;
    const addressed = list.filter((i) => actionSet.has(i.id)).length;
    const resolutionPercent = total > 0 ? Math.round((resolved / total) * 1000) / 10 : 0;
    const severityDistribution = {
      NORMAL: list.filter((i) => i.severity === 'NORMAL').length,
      LOW: list.filter((i) => i.severity === 'LOW').length,
      MEDIUM: list.filter((i) => i.severity === 'MEDIUM').length,
      HIGH: list.filter((i) => i.severity === 'HIGH').length,
    };
    return { total, resolved, unresolved, readdressal, addressed, successfulResolutions: resolved, resolutionPercent, severityDistribution };
  };

  // Monthly (all 12 months of current year)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const currentYear = new Date().getFullYear();
  const monthly = months.map((label, idx) => {
    const bucket = issues.filter((i) => {
      const d = new Date(i.created_at);
      return d.getFullYear() === currentYear && d.getMonth() === idx;
    });
    return { month: label, ...summarize(bucket) };
  });

  // Yearly
  const years = Array.from(new Set([currentYear - 1, currentYear, ...issues.map((i) => new Date(i.created_at).getFullYear())])).sort();
  const yearly = years.map((yr) => ({
    year: String(yr),
    ...summarize(issues.filter((i) => new Date(i.created_at).getFullYear() === yr)),
  }));

  // Course-wise cumulative cards
  const courses = db.prepare(`SELECT id, code, title FROM courses ORDER BY code`).all() as Array<{ id: string; code: string; title: string }>;
  const byCourse = courses.map((c) => ({
    courseId: c.id,
    courseCode: c.code,
    courseTitle: c.title,
    ...summarize(issues.filter((i) => i.course_id === c.id)),
  }));

  res.json({ overall: summarize(issues), monthly, yearly, byCourse });
});

// ========================
// OPPORTUNITY HUB (Section 17)
// Shared Curator management; Admin strictly READ-ONLY (403 on writes!)
// ========================
// Strictly restricted to TRAINEE (browse/bookmark), OPPORTUNITY_CURATOR (manage), ADMIN (read-only).
// COURSE_CREATOR and COURSE_MENTOR receive 403 Forbidden.
router.get('/opportunities', requireAuth, requireRole('TRAINEE', 'OPPORTUNITY_CURATOR', 'ADMIN'), (req: AuthRequest, res) => {
  const category = String(req.query.category || 'ALL').toUpperCase();
  const includeArchived = req.query.includeArchived === 'true' && req.user!.role !== 'TRAINEE';

  let sql = `
    SELECT o.*, u.full_name AS created_by_name, u2.full_name AS updated_by_name,
           EXISTS(SELECT 1 FROM bookmarks b WHERE b.user_id = ? AND b.opportunity_id = o.id) AS is_bookmarked
    FROM opportunities o
    JOIN users u ON u.id = o.created_by_id
    LEFT JOIN users u2 ON u2.id = o.updated_by_id
    WHERE 1=1
  `;
  const params: unknown[] = [req.user!.id];
  if (!includeArchived) {
    sql += ` AND o.is_archived = 0`;
  }
  if (category === 'CONTESTS' || category === 'EXAMINATIONS' || category === 'SCHOLARSHIPS') {
    sql += ` AND o.category = ?`;
    params.push(category);
  }
  sql += ` ORDER BY o.created_at DESC`;

  const rows = (db.prepare(sql).all(...(params as Array<string | number>)) as Array<Record<string, unknown>>).map((r) => ({
    ...r,
    isBookmarked: Boolean(r.is_bookmarked),
    isArchived: Boolean(r.is_archived),
  }));
  res.json({ opportunities: rows, readOnly: req.user!.role !== 'OPPORTUNITY_CURATOR' });
});

const opportunitySchema = z.object({
  title: z.string().min(4).max(180),
  description: z.string().max(2000).optional().default(''),
  category: z.enum(['CONTESTS', 'EXAMINATIONS', 'SCHOLARSHIPS']),
  organization: z.string().min(2).max(140),
  deadlineAt: z.string().nullable().optional(),
  linkUrl: z.string().url(),
});

// OPPORTUNITY_CURATOR ONLY — shared across ALL Curators; Admin returns 403!
router.post('/opportunities', requireAuth, requireRole('OPPORTUNITY_CURATOR'), (req: AuthRequest, res) => {
  const parsed = opportunitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide valid opportunity title, category, organization, and URL.' });
    return;
  }
  const safeUrl = sanitizeSafeHttpUrl(parsed.data.linkUrl);
  if (!safeUrl) {
    res.status(400).json({ error: 'Only HTTP/HTTPS links are permitted.' });
    return;
  }
  const id = uid('opp');
  const ts = nowIso();
  db.prepare(`
    INSERT INTO opportunities (id, title, description, category, organization, deadline_at, link_url, is_archived, created_by_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
  `).run(id, parsed.data.title.trim(), parsed.data.description.trim(), parsed.data.category, parsed.data.organization.trim(), parsed.data.deadlineAt ?? null, safeUrl, req.user!.id, ts, ts);
  res.status(201).json({ id });
});

router.patch('/opportunities/:id', requireAuth, requireRole('OPPORTUNITY_CURATOR'), (req: AuthRequest, res) => {
  const oppId = String(req.params.id);
  const existing = db.prepare(`SELECT * FROM opportunities WHERE id = ?`).get(oppId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Opportunity not found.' });
    return;
  }
  const parsed = opportunitySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid opportunity update payload.' });
    return;
  }
  // Shared Curator management: ANY Curator can edit ANY Curator's opportunity!
  db.prepare(`
    UPDATE opportunities
    SET title = ?, description = ?, category = ?, organization = ?, deadline_at = ?, link_url = ?, updated_by_id = ?, updated_at = ?
    WHERE id = ?
  `).run(
    String(parsed.data.title ?? existing.title),
    parsed.data.description !== undefined ? parsed.data.description.trim() : String(existing.description),
    String(parsed.data.category ?? existing.category),
    String(parsed.data.organization ?? existing.organization),
    parsed.data.deadlineAt !== undefined ? (parsed.data.deadlineAt ?? null) : (existing.deadline_at ? String(existing.deadline_at) : null),
    parsed.data.linkUrl ? (sanitizeSafeHttpUrl(parsed.data.linkUrl) ?? String(existing.link_url)) : String(existing.link_url),
    req.user!.id,
    nowIso(),
    oppId
  );
  res.json({ ok: true });
});

router.post('/opportunities/:id/archive', requireAuth, requireRole('OPPORTUNITY_CURATOR'), (req: AuthRequest, res) => {
  const oppId = String(req.params.id);
  const archive = req.body?.archived !== false;
  db.prepare(`UPDATE opportunities SET is_archived = ?, updated_by_id = ?, updated_at = ? WHERE id = ?`).run(archive ? 1 : 0, req.user!.id, nowIso(), oppId);
  res.json({ ok: true, isArchived: archive });
});

router.post('/opportunities/:id/bookmark', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const oppId = String(req.params.id);
  const existing = db.prepare(`SELECT 1 FROM bookmarks WHERE user_id = ? AND opportunity_id = ?`).get(req.user!.id, oppId);
  if (existing) {
    db.prepare(`DELETE FROM bookmarks WHERE user_id = ? AND opportunity_id = ?`).run(req.user!.id, oppId);
    res.json({ bookmarked: false });
  } else {
    db.prepare(`INSERT INTO bookmarks (user_id, opportunity_id, created_at) VALUES (?, ?, ?)`).run(req.user!.id, oppId, nowIso());
    res.json({ bookmarked: true });
  }
});

// ========================
// CERTIFICATES (Section 18) — AUTO PDF+QR & EXTERNAL_UPLOAD
// ========================
router.get('/certificates/mine', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const rows = db.prepare(`
    SELECT cert.*, c.code AS course_code, c.title AS course_title, c.category AS course_category
    FROM certificates cert
    JOIN courses c ON c.id = cert.course_id
    WHERE cert.user_id = ?
    ORDER BY cert.issued_at DESC
  `).all(req.user!.id);
  res.json({ certificates: rows });
});

router.get('/certificates/course/:courseId', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.courseId);
  const ok = req.user!.role === 'COURSE_CREATOR' ? isAssignedCreator(req.user!.id, courseId) : isAssignedMentor(req.user!.id, courseId);
  if (!ok) {
    res.status(403).json({ error: 'Not assigned to this course.' });
    return;
  }
  const certificates = db.prepare(`
    SELECT cert.*, u.full_name AS trainee_name, u.email AS trainee_email
    FROM certificates cert
    JOIN users u ON u.id = cert.user_id
    WHERE cert.course_id = ?
    ORDER BY cert.issued_at DESC
  `).all(courseId);
  const eligibleTrainees = db.prepare(`
    SELECT u.id, u.full_name, u.email, cr.completed_at
    FROM completion_records cr
    JOIN users u ON u.id = cr.user_id
    WHERE cr.course_id = ? AND cr.module_id IS NULL
  `).all(courseId);
  res.json({ certificates, eligibleTrainees });
});

// EXTERNAL_UPLOAD by Creator or assigned Mentor (Trainees strictly forbidden!)
router.post('/certificates/course/:courseId/upload', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), certUpload.single('file'), (req: AuthRequest, res) => {
  const courseId = String(req.params.courseId);
  const ok = req.user!.role === 'COURSE_CREATOR' ? isAssignedCreator(req.user!.id, courseId) : isAssignedMentor(req.user!.id, courseId);
  if (!ok) {
    res.status(403).json({ error: 'Only the Course Creator or assigned Mentor can upload external certificates.' });
    return;
  }
  const traineeId = String(req.body?.traineeId || '');
  if (!traineeId || !req.file) {
    res.status(400).json({ error: 'Eligible traineeId and certificate file (PDF/PNG/JPEG) are required.' });
    return;
  }

  const eligible = db.prepare(`SELECT 1 FROM completion_records WHERE user_id = ? AND course_id = ? AND module_id IS NULL`).get(traineeId, courseId);
  if (!eligible) {
    res.status(400).json({ error: 'Trainee has not yet completed all required modules for this course.' });
    return;
  }

  const ts = nowIso();
  const existing = db.prepare(`SELECT id, certificate_hash FROM certificates WHERE user_id = ? AND course_id = ?`).get(traineeId, courseId) as { id: string; certificate_hash: string } | undefined;
  let certId = existing?.id ?? uid('cert');
  const hash = existing?.certificate_hash ?? generateCertificateHash();

  if (existing) {
    db.prepare(`UPDATE certificates SET external_file = ?, external_mime = ?, status = 'REISSUED', issued_by_id = ?, updated_at = ? WHERE id = ?`).run(
      req.file.filename, req.file.mimetype, req.user!.id, ts, existing.id
    );
  } else {
    db.prepare(`
      INSERT INTO certificates (id, certificate_hash, user_id, course_id, mode_issued, status, external_file, external_mime, issued_by_id, issued_at, updated_at)
      VALUES (?, ?, ?, ?, 'EXTERNAL_UPLOAD', 'VALID', ?, ?, ?, ?, ?)
    `).run(certId, hash, traineeId, courseId, req.file.filename, req.file.mimetype, req.user!.id, ts, ts);
  }

  const course = db.prepare(`SELECT title FROM courses WHERE id = ?`).get(courseId) as { title: string };
  createNotification({
    userId: traineeId,
    title: `Certificate Ready: ${course.title}`,
    message: 'An externally designed institutional certificate has been assigned to your account.',
    type: 'CERTIFICATE',
    linkUrl: '/trainee/certificates',
  });

  res.status(201).json({ id: certId, certificateHash: hash });
});

router.patch('/certificates/:id/status', requireAuth, requireRole('COURSE_CREATOR', 'ADMIN'), (req: AuthRequest, res) => {
  const status = String(req.body?.status || '').toUpperCase();
  if (!['VALID', 'REVOKED', 'REISSUED'].includes(status)) {
    res.status(400).json({ error: 'Status must be VALID, REVOKED, or REISSUED.' });
    return;
  }
  const cert = db.prepare(`SELECT * FROM certificates WHERE id = ?`).get(String(req.params.id)) as { id: string; course_id: string; user_id: string } | undefined;
  if (!cert) {
    res.status(404).json({ error: 'Certificate not found.' });
    return;
  }
  if (req.user!.role === 'COURSE_CREATOR' && !isAssignedCreator(req.user!.id, cert.course_id)) {
    res.status(403).json({ error: 'Not assigned to this course.' });
    return;
  }
  db.prepare(`UPDATE certificates SET status = ?, updated_at = ? WHERE id = ?`).run(status, nowIso(), cert.id);
  createNotification({
    userId: cert.user_id,
    title: `Certificate Status Changed: ${status}`,
    message: `Your certificate status was updated to ${status}.`,
    type: 'CERTIFICATE',
    linkUrl: '/trainee/certificates',
  });
  res.json({ ok: true, status });
});

// Download real PDF certificate with embedded QR code OR external uploaded file
router.get('/certificates/:id/download', requireAuth, async (req: AuthRequest, res) => {
  const cert = db.prepare(`
    SELECT cert.*, u.full_name, u.email, c.code AS course_code, c.title AS course_title, c.category
    FROM certificates cert
    JOIN users u ON u.id = cert.user_id
    JOIN courses c ON c.id = cert.course_id
    WHERE cert.id = ?
  `).get(String(req.params.id)) as Record<string, unknown> | undefined;

  if (!cert) {
    res.status(404).json({ error: 'Certificate not found.' });
    return;
  }

  const canDownload =
    cert.user_id === req.user!.id ||
    req.user!.role === 'ADMIN' ||
    isAssignedCreator(req.user!.id, String(cert.course_id)) ||
    isAssignedMentor(req.user!.id, String(cert.course_id));

  if (!canDownload) {
    res.status(403).json({ error: 'Access denied to this certificate.' });
    return;
  }

  if (cert.mode_issued === 'EXTERNAL_UPLOAD' && cert.external_file) {
    const resolved = path.resolve(certUploadDir, path.basename(String(cert.external_file)));
    if (resolved.startsWith(certUploadDir + path.sep) && fs.existsSync(resolved)) {
      res.setHeader('Content-Type', String(cert.external_mime || 'application/pdf'));
      res.setHeader('Content-Disposition', `attachment; filename="certificate-${String(cert.course_code)}.pdf"`);
      fs.createReadStream(resolved).pipe(res);
      return;
    }
  }

  // Generate AUTO PDF certificate with real QR code pointing to /verify/:hash
  const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const verifyUrl = `${baseUrl.replace(/\/$/, '')}/verify/${String(cert.certificate_hash)}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 140, margin: 1, color: { dark: '#2F3E46', light: '#F9F8F6' } });
  const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="CAPACITY-CONNECT-${String(cert.certificate_hash)}.pdf"`);

  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 48 });
  doc.pipe(res);

  // Clean background & editorial border
  doc.rect(0, 0, doc.page.width, doc.page.height).fill('#F9F8F6');
  doc.rect(28, 28, doc.page.width - 56, doc.page.height - 56).lineWidth(2).stroke('#2F3E46');
  doc.rect(36, 36, doc.page.width - 72, doc.page.height - 72).lineWidth(0.75).stroke('#52796F');

  doc.fillColor('#C05621').fontSize(11).text('ONE NATION, ONE EDUCATION', 0, 78, { align: 'center' });
  doc.fillColor('#2F3E46').fontSize(30).text('CAPACITY CONNECT', 0, 102, { align: 'center' });
  doc.fillColor('#52796F').fontSize(13).text('Certificate of Completion', 0, 144, { align: 'center' });

  doc.fillColor('#6B7280').fontSize(12).text('This certifies that', 0, 198, { align: 'center' });
  doc.fillColor('#1F2937').fontSize(28).text(String(cert.full_name), 0, 224, { align: 'center' });
  doc.fillColor('#6B7280').fontSize(12).text('has successfully satisfied all required modules and gate assessments for', 0, 272, { align: 'center' });
  doc.fillColor('#2F3E46').fontSize(20).text(`${String(cert.course_code)}: ${String(cert.course_title)}`, 64, 300, { align: 'center', width: doc.page.width - 128 });
  doc.fillColor('#6B7280').fontSize(11).text(`Domain: ${String(cert.category)}  ·  Issued: ${new Date(String(cert.issued_at)).toLocaleDateString('en-IN')}  ·  Status: ${String(cert.status)}`, 0, 350, { align: 'center' });

  doc.image(qrBuffer, doc.page.width - 168, doc.page.height - 178, { width: 108 });
  doc.fillColor('#6B7280').fontSize(8.5).text(`ID: ${String(cert.certificate_hash)}`, 58, doc.page.height - 110);
  doc.fillColor('#6B7280').fontSize(8.5).text(`Verify online: /verify/${String(cert.certificate_hash)}`, 58, doc.page.height - 96);
  doc.fillColor('#2F3E46').fontSize(10).text('Verified Digital Certificate', 58, doc.page.height - 134);

  doc.end();
});

// PUBLIC certificate verification endpoint at /api/verify/:hash
router.get('/verify/:hash', (req, res) => {
  const hash = String(req.params.hash).trim().toUpperCase();
  const cert = db.prepare(`
    SELECT cert.certificate_hash, cert.mode_issued, cert.status, cert.issued_at, cert.updated_at,
           u.full_name AS recipient_name, c.code AS course_code, c.title AS course_title, c.category
    FROM certificates cert
    JOIN users u ON u.id = cert.user_id
    JOIN courses c ON c.id = cert.course_id
    WHERE UPPER(cert.certificate_hash) = ?
  `).get(hash);

  if (!cert) {
    res.status(404).json({ verified: false, error: 'No certificate record matches this verification hash.' });
    return;
  }
  res.json({ verified: true, certificate: cert });
});

export default router;
