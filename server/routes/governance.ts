import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import { db, uid, nowIso, withTransaction } from '../db/database.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { evaluateCompetencyEligibility, sanitizeSafeHttpUrl } from '../services/domainLogic.ts';
import { createNotification, getSlaConfig, runSlaEscalationCheck } from '../services/notifications.ts';

const router = Router();

const uploadBase = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(process.cwd(), 'storage', 'uploads');
const libUploadDir = path.join(uploadBase, 'library');
fs.mkdirSync(libUploadDir, { recursive: true });

const ALLOWED_LIB_MIME = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'image/png',
  'image/jpeg',
]);
const ALLOWED_LIB_EXT = new Set(['.pdf', '.pptx', '.docx', '.txt', '.png', '.jpg', '.jpeg']);

const libUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, libUploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_LIB_EXT.has(ext) ? ext : '.bin';
      cb(null, `lib_${Date.now()}_${Math.random().toString(36).slice(2, 10)}${safeExt}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_LIB_MIME.has(file.mimetype) || !ALLOWED_LIB_EXT.has(ext)) {
      cb(new Error('Invalid file type. Allowed: PDF, PPTX, DOCX, TXT, PNG, JPEG (max 10 MB).'));
      return;
    }
    cb(null, true);
  },
});

const LIBRARY_SECTIONS = [
  'PUBLICATIONS',
  'RESEARCH_PAPERS',
  'PROJECTS',
  'PRESENTATIONS',
  'RECORDED_LECTURES',
  'STUDY_MATERIALS',
  'OTHER',
] as const;

function ensureLibrary(trainerId: string): string {
  const row = db.prepare(`SELECT id FROM trainer_libraries WHERE trainer_id = ?`).get(trainerId) as { id: string } | undefined;
  if (row) return row.id;
  const id = uid('lib');
  db.prepare(`INSERT INTO trainer_libraries (id, trainer_id) VALUES (?, ?)`).run(id, trainerId);
  return id;
}

function getTrainerDetailsList() {
  const rows = db.prepare(`
    SELECT u.id AS user_id, u.full_name, u.email, u.role, u.is_active,
           tp.id AS trainer_id, tp.designation, tp.department, tp.bio, tp.approval_status, tp.years_exp
    FROM users u
    JOIN trainer_profiles tp ON tp.user_id = u.id
    WHERE u.role IN ('COURSE_CREATOR', 'COURSE_MENTOR')
    ORDER BY u.full_name ASC
  `).all() as Array<Record<string, unknown>>;

  return rows.map((r) => {
    const trainerId = String(r.trainer_id);
    const userId = String(r.user_id);
    const skills = (db.prepare(`SELECT s.name FROM skills s JOIN trainer_skills ts ON ts.skill_id = s.id WHERE ts.trainer_id = ?`).all(trainerId) as Array<{ name: string }>).map((s) => s.name);
    const qualifications = (db.prepare(`SELECT q.name FROM qualifications q JOIN trainer_qualifications tq ON tq.qualification_id = q.id WHERE tq.trainer_id = ?`).all(trainerId) as Array<{ name: string }>).map((q) => q.name);
    const libraryCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM trainer_library_items li JOIN trainer_libraries l ON l.id = li.library_id WHERE l.trainer_id = ?`).get(userId) as { cnt: number }).cnt;
    const assignedIssuesOpen = (db.prepare(`
      SELECT COUNT(*) AS cnt FROM issues i
      WHERE i.status != 'RESOLVED' AND (
        EXISTS (SELECT 1 FROM course_mentor_assignments ma WHERE ma.course_id = i.course_id AND ma.mentor_id = ?)
        OR EXISTS (SELECT 1 FROM course_creator_assignments ca WHERE ca.course_id = i.course_id AND ca.creator_id = ?)
      )
    `).get(userId, userId) as { cnt: number }).cnt;
    const assignedIssuesResolved = (db.prepare(`
      SELECT COUNT(*) AS cnt FROM issues i
      WHERE i.status = 'RESOLVED' AND (
        EXISTS (SELECT 1 FROM course_mentor_assignments ma WHERE ma.course_id = i.course_id AND ma.mentor_id = ?)
        OR EXISTS (SELECT 1 FROM course_creator_assignments ca WHERE ca.course_id = i.course_id AND ca.creator_id = ?)
      )
    `).get(userId, userId) as { cnt: number }).cnt;

    return {
      user_id: userId,
      trainer_id: trainerId,
      full_name: String(r.full_name),
      email: String(r.email),
      role: String(r.role),
      is_active: Number(r.is_active),
      designation: r.designation ? String(r.designation) : null,
      department: r.department ? String(r.department) : null,
      bio: r.bio ? String(r.bio) : null,
      approval_status: String(r.approval_status),
      years_exp: Number(r.years_exp || 0),
      skills,
      qualifications,
      libraryCount,
      issueStatus: { open: assignedIssuesOpen, resolved: assignedIssuesResolved },
    };
  });
}

// ========================
// TRAINER LIBRARY (Section 14)
// ========================
router.get('/library/mine', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const libId = ensureLibrary(req.user!.id);
  const items = db.prepare(`SELECT * FROM trainer_library_items WHERE library_id = ? ORDER BY updated_at DESC`).all(libId);
  res.json({ libraryId: libId, sections: LIBRARY_SECTIONS, items });
});

router.post('/library/items', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), libUpload.single('file'), (req: AuthRequest, res) => {
  const libId = ensureLibrary(req.user!.id);
  const section = String(req.body?.section || 'OTHER').toUpperCase();
  if (!LIBRARY_SECTIONS.includes(section as typeof LIBRARY_SECTIONS[number])) {
    res.status(400).json({ error: 'Invalid library section.' });
    return;
  }
  const title = String(req.body?.title || '').trim();
  const description = String(req.body?.description || '').trim();
  if (title.length < 2) {
    res.status(400).json({ error: 'Item title is required.' });
    return;
  }
  const resourceUrl = sanitizeSafeHttpUrl(req.body?.resourceUrl);
  const id = uid('li');
  const ts = nowIso();
  db.prepare(`
    INSERT INTO trainer_library_items (id, library_id, section, title, description, resource_url, stored_file, original_name, mime_type, file_size, uploaded_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, libId, section, title, description, resourceUrl,
    req.file?.filename ?? null, req.file?.originalname ?? null, req.file?.mimetype ?? null, req.file?.size ?? null, ts, ts
  );
  res.status(201).json({ id });
});

router.patch('/library/items/:id', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const libId = ensureLibrary(req.user!.id);
  const itemId = String(req.params.id);
  const item = db.prepare(`SELECT * FROM trainer_library_items WHERE id = ? AND library_id = ?`).get(itemId, libId) as Record<string, unknown> | undefined;
  if (!item) {
    res.status(404).json({ error: 'Library item not found in your library.' });
    return;
  }
  db.prepare(`UPDATE trainer_library_items SET title = ?, description = ?, section = ?, resource_url = ?, updated_at = ? WHERE id = ?`).run(
    String(req.body?.title ?? item.title).trim(),
    String(req.body?.description ?? item.description).trim(),
    String(req.body?.section ?? item.section).toUpperCase(),
    req.body?.resourceUrl !== undefined
      ? sanitizeSafeHttpUrl(String(req.body.resourceUrl))
      : (item.resource_url ? String(item.resource_url) : null),
    nowIso(),
    itemId
  );
  res.json({ ok: true });
});

router.delete('/library/items/:id', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const libId = ensureLibrary(req.user!.id);
  const itemId = String(req.params.id);
  const item = db.prepare(`SELECT stored_file FROM trainer_library_items WHERE id = ? AND library_id = ?`).get(itemId, libId) as { stored_file: string | null } | undefined;
  if (!item) {
    res.status(404).json({ error: 'Library item not found in your library.' });
    return;
  }
  if (item.stored_file) {
    const p = path.resolve(libUploadDir, path.basename(item.stored_file));
    if (p.startsWith(libUploadDir + path.sep) && fs.existsSync(p)) {
      fs.unlinkSync(p);
    }
  }
  db.prepare(`DELETE FROM trainer_library_items WHERE id = ?`).run(itemId);
  res.json({ ok: true });
});

// Admin can view Trainer Libraries (read-only) for BOTH eligible & ineligible creators and mentors
router.get('/library/trainer/:trainerUserId', requireAuth, requireRole('ADMIN'), (req: AuthRequest, res) => {
  const userId = String(req.params.trainerUserId);
  const trainer = db.prepare(`
    SELECT u.id, u.full_name, u.email, u.role, tp.designation, tp.department, tp.approval_status, tp.years_exp
    FROM users u
    LEFT JOIN trainer_profiles tp ON tp.user_id = u.id
    WHERE u.id = ? AND u.role IN ('COURSE_CREATOR','COURSE_MENTOR')
  `).get(userId);
  if (!trainer) {
    res.status(404).json({ error: 'Trainer not found.' });
    return;
  }
  const lib = db.prepare(`SELECT id FROM trainer_libraries WHERE trainer_id = ?`).get(userId) as { id: string } | undefined;
  const items = lib ? db.prepare(`SELECT * FROM trainer_library_items WHERE library_id = ? ORDER BY section, updated_at DESC`).all(lib.id) : [];
  res.json({ trainer, sections: LIBRARY_SECTIONS, items, readOnly: true });
});

router.get('/library/files/:itemId', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR', 'ADMIN'), (req: AuthRequest, res) => {
  const item = db.prepare(`
    SELECT li.*, l.trainer_id FROM trainer_library_items li
    JOIN trainer_libraries l ON l.id = li.library_id
    WHERE li.id = ?
  `).get(String(req.params.itemId)) as Record<string, unknown> | undefined;

  if (!item || !item.stored_file) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  if (req.user!.role !== 'ADMIN' && item.trainer_id !== req.user!.id) {
    res.status(403).json({ error: 'You may only download files from your own Trainer Library.' });
    return;
  }
  const resolved = path.resolve(libUploadDir, path.basename(String(item.stored_file)));
  if (!resolved.startsWith(libUploadDir + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Stored file missing on server.' });
    return;
  }
  res.setHeader('Content-Type', String(item.mime_type || 'application/octet-stream'));
  res.setHeader('Content-Disposition', `attachment; filename="${String(item.original_name || 'resource').replace(/"/g, '')}"`);
  fs.createReadStream(resolved).pipe(res);
});

// ========================
// ADMIN DASHBOARD & GOVERNANCE (Section 21, 12, 13)
// ========================
router.get('/admin/overview', requireAuth, requireRole('ADMIN'), (_req, res) => {
  runSlaEscalationCheck();
  const counts = {
    totalUsers: (db.prepare(`SELECT COUNT(*) AS c FROM users`).get() as { c: number }).c,
    trainees: (db.prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'TRAINEE'`).get() as { c: number }).c,
    creators: (db.prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'COURSE_CREATOR'`).get() as { c: number }).c,
    mentors: (db.prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'COURSE_MENTOR'`).get() as { c: number }).c,
    curators: (db.prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'OPPORTUNITY_CURATOR'`).get() as { c: number }).c,
    admins: (db.prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'ADMIN'`).get() as { c: number }).c,
    pendingTrainers: (db.prepare(`SELECT COUNT(*) AS c FROM trainer_profiles WHERE approval_status = 'PENDING'`).get() as { c: number }).c,
    publishedCourses: (db.prepare(`SELECT COUNT(*) AS c FROM courses WHERE status = 'PUBLISHED'`).get() as { c: number }).c,
    archivedCourses: (db.prepare(`SELECT COUNT(*) AS c FROM courses WHERE status = 'ARCHIVED'`).get() as { c: number }).c,
    totalEnrollments: (db.prepare(`SELECT COUNT(*) AS c FROM enrollments`).get() as { c: number }).c,
    openIssues: (db.prepare(`SELECT COUNT(*) AS c FROM issues WHERE status != 'RESOLVED'`).get() as { c: number }).c,
    overdueIssues: (db.prepare(`SELECT COUNT(*) AS c FROM issues WHERE status != 'RESOLVED' AND escalated = 1`).get() as { c: number }).c,
    certificatesIssued: (db.prepare(`SELECT COUNT(*) AS c FROM certificates`).get() as { c: number }).c,
    opportunitiesActive: (db.prepare(`SELECT COUNT(*) AS c FROM opportunities WHERE is_archived = 0`).get() as { c: number }).c,
  };
  const roleDistribution = [
    { role: 'Trainees', count: counts.trainees },
    { role: 'Course Creators', count: counts.creators },
    { role: 'Course Mentors', count: counts.mentors },
    { role: 'Curators', count: counts.curators },
    { role: 'Admin', count: counts.admins },
  ];
  res.json({ counts, roleDistribution });
});

router.get('/admin/users', requireAuth, requireRole('ADMIN'), (_req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.email, u.full_name, u.role, u.is_active, u.created_at,
           tp.id AS trainer_id, tp.designation, tp.department, tp.approval_status, tp.years_exp
    FROM users u
    LEFT JOIN trainer_profiles tp ON tp.user_id = u.id
    ORDER BY u.created_at DESC
  `).all();
  res.json({ users });
});

router.patch('/admin/trainers/:trainerId/approval', requireAuth, requireRole('ADMIN'), (req: AuthRequest, res) => {
  const status = String(req.body?.status || '').toUpperCase();
  if (!['APPROVED', 'REJECTED', 'PENDING'].includes(status)) {
    res.status(400).json({ error: 'Invalid approval status.' });
    return;
  }
  const tr = db.prepare(`SELECT user_id FROM trainer_profiles WHERE id = ?`).get(String(req.params.trainerId)) as { user_id: string } | undefined;
  if (!tr) {
    res.status(404).json({ error: 'Trainer profile not found.' });
    return;
  }
  db.prepare(`UPDATE trainer_profiles SET approval_status = ? WHERE id = ?`).run(status, String(req.params.trainerId));
  createNotification({
    userId: tr.user_id,
    title: `Trainer Account ${status}`,
    message: `Administrator updated your trainer approval status to ${status}.`,
    type: 'TRAINER_APPROVAL',
  });
  res.json({ ok: true, status });
});

router.get('/admin/courses', requireAuth, requireRole('ADMIN'), (_req, res) => {
  // Strictly READ-ONLY course oversight (Admin does NOT get Creator/Mentor editing rights!)
  const courses = db.prepare(`
    SELECT c.id, c.code, c.title, c.category, c.difficulty, c.status, c.certificate_mode, c.gate_passing_percent,
      (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS enrollment_count,
      (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id AND m.status = 'PUBLISHED') AS published_modules,
      (SELECT COUNT(*) FROM issues i WHERE i.course_id = c.id AND i.status != 'RESOLVED') AS open_issues
    FROM courses c
    ORDER BY c.created_at DESC
  `).all();
  res.json({ courses, readOnly: true });
});

router.get('/admin/skills-qualifications', requireAuth, requireRole('ADMIN'), (_req, res) => {
  const skills = db.prepare(`SELECT * FROM skills ORDER BY name`).all();
  const qualifications = db.prepare(`SELECT * FROM qualifications ORDER BY name`).all();
  res.json({ skills, qualifications });
});

// ========================
// COMPETENCY MAPPING (Section 12 — INDEPENDENT of Trainer Recruitment)
// Deterministic matching: (Skills satisfied) AND (Qualifications satisfied)
// No ranking, no "best trainer", no auto-relaxation!
// ========================
router.get('/admin/competency-criteria', requireAuth, requireRole('ADMIN'), (_req, res) => {
  const rows = (db.prepare(`SELECT * FROM competency_criteria ORDER BY target_role, updated_at DESC`).all() as Array<Record<string, unknown>>).map((r) => ({
    ...r,
    skills: JSON.parse(String(r.skills_json)),
    qualifications: JSON.parse(String(r.qualifications_json)),
  }));
  res.json({ criteria: rows });
});

function buildIneligibilityReasons(params: {
  skillsResult: { satisfied: boolean; matched: string[]; missing: string[] };
  qualificationsResult: { satisfied: boolean; matched: string[]; missing: string[] };
  skillsLogic: 'AND' | 'OR';
  qualificationsLogic: 'AND' | 'OR';
  approvalStatus?: string;
}): string[] {
  const reasons: string[] = [];
  if (!params.skillsResult.satisfied) {
    const modeNote = params.skillsLogic === 'OR' ? 'any one of' : 'all required';
    reasons.push(`Missing skills (${modeNote}): ${params.skillsResult.missing.join(', ')}`);
  }
  if (!params.qualificationsResult.satisfied) {
    const modeNote = params.qualificationsLogic === 'OR' ? 'any one of' : 'all required';
    reasons.push(`Missing qualifications (${modeNote}): ${params.qualificationsResult.missing.join(', ')}`);
  }
  if (params.approvalStatus && params.approvalStatus !== 'APPROVED') {
    reasons.push(`Account approval status is ${params.approvalStatus} (must be APPROVED for assignment)`);
  }
  return reasons;
}

router.post('/admin/competency-criteria', requireAuth, requireRole('ADMIN'), (req: AuthRequest, res) => {
  const parsed = z.object({
    targetRole: z.enum(['COURSE_CREATOR', 'COURSE_MENTOR', 'BOTH']),
    title: z.string().min(3).max(160),
    skillsLogic: z.enum(['AND', 'OR']),
    skills: z.array(z.string().min(1)),
    qualificationsLogic: z.enum(['AND', 'OR']),
    qualifications: z.array(z.string().min(1)),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide valid competency criteria definition.' });
    return;
  }
  const id = uid('cc');
  db.prepare(`
    INSERT INTO competency_criteria (id, target_role, title, skills_logic, skills_json, qualifications_logic, qualifications_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, parsed.data.targetRole, parsed.data.title.trim(), parsed.data.skillsLogic, JSON.stringify(parsed.data.skills), parsed.data.qualificationsLogic, JSON.stringify(parsed.data.qualifications), nowIso());
  res.status(201).json({ id });
});

router.get('/admin/competency-criteria/:id/evaluate', requireAuth, requireRole('ADMIN'), (req: AuthRequest, res) => {
  const row = db.prepare(`SELECT * FROM competency_criteria WHERE id = ?`).get(String(req.params.id)) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Competency criteria not found.' });
    return;
  }
  const requiredSkills = JSON.parse(String(row.skills_json)) as string[];
  const requiredQualifications = JSON.parse(String(row.qualifications_json)) as string[];
  const skillsLogic = String(row.skills_logic) as 'AND' | 'OR';
  const qualificationsLogic = String(row.qualifications_logic) as 'AND' | 'OR';
  const rawRoleFilter = String(req.query.roleFilter || row.target_role || 'BOTH').toUpperCase();
  const roleFilter =
    rawRoleFilter === 'COURSE_CREATOR' || rawRoleFilter === 'COURSE_MENTOR' || rawRoleFilter === 'BOTH'
      ? rawRoleFilter
      : 'BOTH';

  const trainers = getTrainerDetailsList().filter((t) =>
    roleFilter === 'BOTH' ? true : t.role === roleFilter
  );
  const results = trainers.map((t) => {
    const evalRes = evaluateCompetencyEligibility({
      candidateSkills: t.skills,
      candidateQualifications: t.qualifications,
      requiredSkills,
      skillsLogic,
      requiredQualifications,
      qualificationsLogic,
    });
    const missingCriteriaReasons = buildIneligibilityReasons({
      skillsResult: evalRes.skillsResult,
      qualificationsResult: evalRes.qualificationsResult,
      skillsLogic,
      qualificationsLogic,
    });
    const ineligibilityReasons = buildIneligibilityReasons({
      skillsResult: evalRes.skillsResult,
      qualificationsResult: evalRes.qualificationsResult,
      skillsLogic,
      qualificationsLogic,
      approvalStatus: t.approval_status,
    });
    return {
      userId: t.user_id,
      trainerId: t.trainer_id,
      role: t.role,
      fullName: t.full_name,
      email: t.email,
      designation: t.designation,
      department: t.department,
      yearsExp: t.years_exp,
      approvalStatus: t.approval_status,
      skills: t.skills,
      qualifications: t.qualifications,
      libraryCount: t.libraryCount,
      issueStatus: t.issueStatus,
      ...evalRes,
      missingCriteriaReasons,
      ineligibilityReasons,
      canAssign: evalRes.eligible && t.approval_status === 'APPROVED',
    };
  });

  const qualifyingCount = results.filter((r) => r.eligible).length;
  const ineligibleCount = results.length - qualifyingCount;
  res.json({
    criteria: { ...row, skills: requiredSkills, qualifications: requiredQualifications },
    roleFilter,
    counts: { total: results.length, eligible: qualifyingCount, ineligible: ineligibleCount },
    qualifyingCount,
    warning:
      qualifyingCount === 0
        ? 'No candidates satisfy both the Skills and Qualifications groups. Criteria have NOT been relaxed automatically.'
        : null,
    results,
  });
});

// Direct recruitment assignment using a Competency Criteria definition (strictly enforces role, approval & eligibility!)
router.post('/admin/competency-criteria/:id/assign', requireAuth, requireRole('ADMIN'), (req: AuthRequest, res) => {
  const row = db.prepare(`SELECT * FROM competency_criteria WHERE id = ?`).get(String(req.params.id)) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Competency criteria not found.' });
    return;
  }
  const trainerUserId = String(req.body?.trainerUserId || '');
  const courseId = String(req.body?.courseId || '');
  const rawRoleFilter = String(req.body?.roleFilter || row.target_role || 'BOTH').toUpperCase();
  if (!trainerUserId || !courseId) {
    res.status(400).json({ error: 'trainerUserId and courseId are required.' });
    return;
  }
  const trainer = getTrainerDetailsList().find((t) => t.user_id === trainerUserId);
  if (!trainer) {
    res.status(404).json({ error: 'Trainer account not found.' });
    return;
  }
  if (rawRoleFilter !== 'BOTH' && trainer.role !== rawRoleFilter) {
    res.status(400).json({ error: `Trainer role (${trainer.role}) does not match selected trainer type (${rawRoleFilter}).` });
    return;
  }
  if (trainer.approval_status !== 'APPROVED') {
    res.status(400).json({ error: 'Only approved trainer accounts may be assigned.' });
    return;
  }

  const requiredSkills = JSON.parse(String(row.skills_json)) as string[];
  const requiredQualifications = JSON.parse(String(row.qualifications_json)) as string[];
  const skillsLogic = String(row.skills_logic) as 'AND' | 'OR';
  const qualificationsLogic = String(row.qualifications_logic) as 'AND' | 'OR';
  const match = evaluateCompetencyEligibility({
    candidateSkills: trainer.skills,
    candidateQualifications: trainer.qualifications,
    requiredSkills,
    skillsLogic,
    requiredQualifications,
    qualificationsLogic,
  });
  if (!match.eligible) {
    const reasons = buildIneligibilityReasons({
      skillsResult: match.skillsResult,
      qualificationsResult: match.qualificationsResult,
      skillsLogic,
      qualificationsLogic,
    });
    res.status(400).json({ error: `Ineligible candidate cannot be recruited. ${reasons.join(' · ')}` });
    return;
  }

  const course = db.prepare(`SELECT id, title FROM courses WHERE id = ?`).get(courseId) as { id: string; title: string } | undefined;
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  withTransaction(() => {
    if (trainer.role === 'COURSE_MENTOR') {
      db.prepare(`INSERT OR IGNORE INTO course_mentor_assignments (id, course_id, mentor_id, assigned_at) VALUES (?, ?, ?, ?)`).run(uid('ma'), courseId, trainerUserId, nowIso());
    } else {
      db.prepare(`INSERT OR IGNORE INTO course_creator_assignments (id, course_id, creator_id, assigned_at) VALUES (?, ?, ?, ?)`).run(uid('ca'), courseId, trainerUserId, nowIso());
    }
    createNotification({
      userId: trainerUserId,
      title: `Recruited & Assigned: ${course.title}`,
      message: `Admin selected and assigned you (${String(trainer.role)}) via competency evaluation "${String(row.title)}".`,
      type: 'RECRUITMENT_ASSIGNMENT',
      linkUrl: trainer.role === 'COURSE_MENTOR' ? `/mentor/course/${courseId}` : `/creator/course/${courseId}`,
    });
  });

  res.json({ ok: true, assignedRole: trainer.role, courseTitle: course.title });
});

// ========================
// TRAINER RECRUITMENT (Section 13 — SEPARATE workflow from Competency Mapping)
// ========================
router.get('/admin/recruitment', requireAuth, requireRole('ADMIN'), (_req, res) => {
  const rows = (db.prepare(`
    SELECT rr.*, c.code AS course_code, c.title AS course_title
    FROM recruitment_requirements rr
    LEFT JOIN courses c ON c.id = rr.course_id
    ORDER BY rr.created_at DESC
  `).all() as Array<Record<string, unknown>>).map((r) => ({
    ...r,
    rolesNeeded: JSON.parse(String(r.roles_needed)),
    skills: JSON.parse(String(r.skills_json)),
    qualifications: JSON.parse(String(r.qualifications_json)),
  }));
  res.json({ requirements: rows });
});

router.post('/admin/recruitment', requireAuth, requireRole('ADMIN'), (req: AuthRequest, res) => {
  const parsed = z.object({
    courseId: z.string().nullable().optional(),
    title: z.string().min(4).max(160),
    rolesNeeded: z.array(z.enum(['COURSE_CREATOR', 'COURSE_MENTOR'])).min(1),
    skillsLogic: z.enum(['AND', 'OR']),
    skills: z.array(z.string().min(1)),
    qualificationsLogic: z.enum(['AND', 'OR']),
    qualifications: z.array(z.string().min(1)),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide valid recruitment requirement details.' });
    return;
  }
  const id = uid('req');
  db.prepare(`
    INSERT INTO recruitment_requirements (id, course_id, title, roles_needed, skills_logic, skills_json, qualifications_logic, qualifications_json, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?)
  `).run(
    id, parsed.data.courseId ?? null, parsed.data.title.trim(),
    JSON.stringify(parsed.data.rolesNeeded), parsed.data.skillsLogic, JSON.stringify(parsed.data.skills),
    parsed.data.qualificationsLogic, JSON.stringify(parsed.data.qualifications), nowIso()
  );
  res.status(201).json({ id });
});

router.get('/admin/recruitment/:id/candidates', requireAuth, requireRole('ADMIN'), (req: AuthRequest, res) => {
  const reqRow = db.prepare(`SELECT * FROM recruitment_requirements WHERE id = ?`).get(String(req.params.id)) as Record<string, unknown> | undefined;
  if (!reqRow) {
    res.status(404).json({ error: 'Recruitment requirement not found.' });
    return;
  }
  const rolesNeeded = JSON.parse(String(reqRow.roles_needed)) as string[];
  const requiredSkills = JSON.parse(String(reqRow.skills_json)) as string[];
  const requiredQualifications = JSON.parse(String(reqRow.qualifications_json)) as string[];

  const candidates = getTrainerDetailsList()
    .filter((t) => rolesNeeded.includes(String(t.role)))
    .map((t) => {
      const skillsLogic = String(reqRow.skills_logic) as 'AND' | 'OR';
      const qualificationsLogic = String(reqRow.qualifications_logic) as 'AND' | 'OR';
      const match = evaluateCompetencyEligibility({
        candidateSkills: t.skills,
        candidateQualifications: t.qualifications,
        requiredSkills,
        skillsLogic,
        requiredQualifications,
        qualificationsLogic,
      });
      const missingCriteriaReasons = buildIneligibilityReasons({
        skillsResult: match.skillsResult,
        qualificationsResult: match.qualificationsResult,
        skillsLogic,
        qualificationsLogic,
      });
      const ineligibilityReasons = buildIneligibilityReasons({
        skillsResult: match.skillsResult,
        qualificationsResult: match.qualificationsResult,
        skillsLogic,
        qualificationsLogic,
        approvalStatus: t.approval_status,
      });
      return {
        ...t,
        ...match,
        missingCriteriaReasons,
        ineligibilityReasons,
        canAssign: match.eligible && t.approval_status === 'APPROVED',
      };
    });

  const eligibleCount = candidates.filter((c) => c.eligible).length;
  const eligibleApprovedCount = candidates.filter((c) => c.canAssign).length;
  res.json({
    requirement: { ...reqRow, rolesNeeded, skills: requiredSkills, qualifications: requiredQualifications },
    counts: { total: candidates.length, eligible: eligibleCount, ineligible: candidates.length - eligibleCount },
    eligibleApprovedCount,
    warning: eligibleApprovedCount === 0 ? 'No approved trainers currently meet all role-specific criteria.' : null,
    candidates,
  });
});

router.post('/admin/recruitment/:id/assign', requireAuth, requireRole('ADMIN'), (req: AuthRequest, res) => {
  const reqRow = db.prepare(`SELECT * FROM recruitment_requirements WHERE id = ?`).get(String(req.params.id)) as Record<string, unknown> | undefined;
  if (!reqRow) {
    res.status(404).json({ error: 'Recruitment requirement not found.' });
    return;
  }
  const trainerUserId = String(req.body?.trainerUserId || '');
  const courseId = String(req.body?.courseId || reqRow.course_id || '');
  if (!trainerUserId || !courseId) {
    res.status(400).json({ error: 'trainerUserId and courseId are required.' });
    return;
  }
  const trainer = getTrainerDetailsList().find((t) => t.user_id === trainerUserId);
  if (!trainer) {
    res.status(404).json({ error: 'Trainer account not found.' });
    return;
  }
  const rolesNeeded = JSON.parse(String(reqRow.roles_needed)) as string[];
  if (!rolesNeeded.includes(String(trainer.role))) {
    res.status(400).json({ error: `Trainer role (${String(trainer.role)}) is not permitted for this requirement (${rolesNeeded.join(', ')}).` });
    return;
  }
  if (trainer.approval_status !== 'APPROVED') {
    res.status(400).json({ error: 'Only approved trainer accounts may be assigned.' });
    return;
  }
  const requiredSkills = JSON.parse(String(reqRow.skills_json)) as string[];
  const requiredQualifications = JSON.parse(String(reqRow.qualifications_json)) as string[];
  const skillsLogic = String(reqRow.skills_logic) as 'AND' | 'OR';
  const qualificationsLogic = String(reqRow.qualifications_logic) as 'AND' | 'OR';
  const match = evaluateCompetencyEligibility({
    candidateSkills: trainer.skills,
    candidateQualifications: trainer.qualifications,
    requiredSkills,
    skillsLogic,
    requiredQualifications,
    qualificationsLogic,
  });
  if (!match.eligible) {
    const reasons = buildIneligibilityReasons({
      skillsResult: match.skillsResult,
      qualificationsResult: match.qualificationsResult,
      skillsLogic,
      qualificationsLogic,
    });
    res.status(400).json({ error: `Ineligible candidate cannot be assigned. ${reasons.join(' · ')}` });
    return;
  }

  const course = db.prepare(`SELECT id, title FROM courses WHERE id = ?`).get(courseId) as { id: string; title: string } | undefined;
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  withTransaction(() => {
    if (trainer.role === 'COURSE_MENTOR') {
      db.prepare(`INSERT OR IGNORE INTO course_mentor_assignments (id, course_id, mentor_id, assigned_at) VALUES (?, ?, ?, ?)`).run(uid('ma'), courseId, trainerUserId, nowIso());
    } else {
      db.prepare(`INSERT OR IGNORE INTO course_creator_assignments (id, course_id, creator_id, assigned_at) VALUES (?, ?, ?, ?)`).run(uid('ca'), courseId, trainerUserId, nowIso());
    }
    createNotification({
      userId: trainerUserId,
      title: `Recruited & Assigned: ${course.title}`,
      message: `Admin selected and assigned you (${String(trainer.role)}) under requirement "${String(reqRow.title)}".`,
      type: 'RECRUITMENT_ASSIGNMENT',
      linkUrl: trainer.role === 'COURSE_MENTOR' ? `/mentor/course/${courseId}` : `/creator/course/${courseId}`,
    });
  });

  res.json({ ok: true });
});

// ========================
// SLA CONFIG & PLATFORM SETTINGS
// ========================
router.get('/admin/sla-config', requireAuth, requireRole('ADMIN'), (_req, res) => {
  res.json({ config: getSlaConfig() });
});

router.patch('/admin/sla-config', requireAuth, requireRole('ADMIN'), (req: AuthRequest, res) => {
  const parsed = z.object({
    threshold_x: z.number().int().min(1),
    threshold_y: z.number().int().min(2),
    threshold_z: z.number().int().min(3),
    normal_hours: z.number().int().min(1).max(720),
    low_hours: z.number().int().min(1).max(720),
    medium_hours: z.number().int().min(1).max(720),
    high_hours: z.number().int().min(1).max(720),
    required_yes_percent: z.number().int().min(1).max(100),
    min_response_percent: z.number().int().min(1).max(100),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid SLA configuration values.' });
    return;
  }
  const d = parsed.data;
  if (!(d.threshold_x < d.threshold_y && d.threshold_y < d.threshold_z)) {
    res.status(400).json({ error: 'Thresholds must strictly satisfy x < y < z.' });
    return;
  }
  db.prepare(`
    UPDATE sla_configurations
    SET threshold_x = ?, threshold_y = ?, threshold_z = ?, normal_hours = ?, low_hours = ?, medium_hours = ?, high_hours = ?, required_yes_percent = ?, min_response_percent = ?
    WHERE id = 'default'
  `).run(d.threshold_x, d.threshold_y, d.threshold_z, d.normal_hours, d.low_hours, d.medium_hours, d.high_hours, d.required_yes_percent, d.min_response_percent);
  res.json({ ok: true, config: getSlaConfig() });
});

router.get('/admin/settings', requireAuth, requireRole('ADMIN'), (_req, res) => {
  res.json({ settings: db.prepare(`SELECT * FROM platform_settings WHERE id = 'default'`).get() });
});

router.patch('/admin/settings', requireAuth, requireRole('ADMIN'), (req: AuthRequest, res) => {
  const cur = db.prepare(`SELECT * FROM platform_settings WHERE id = 'default'`).get() as Record<string, unknown>;
  db.prepare(`UPDATE platform_settings SET allow_public_registration = ?, retention_days_archived = ?, updated_at = ? WHERE id = 'default'`).run(
    req.body?.allow_public_registration === undefined ? Number(cur.allow_public_registration) : (req.body.allow_public_registration ? 1 : 0),
    Number(req.body?.retention_days_archived ?? cur.retention_days_archived),
    nowIso()
  );
  res.json({ ok: true, settings: db.prepare(`SELECT * FROM platform_settings WHERE id = 'default'`).get() });
});

export default router;
