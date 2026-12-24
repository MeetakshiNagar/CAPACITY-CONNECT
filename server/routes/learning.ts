import { Router } from 'express';
import crypto from 'node:crypto';
import { db, uid, nowIso, withTransaction } from '../db/database.ts';
import { isEnrolledTrainee, requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import {
  computeQuestionTimeAnalytics,
  generateCertificateHash,
  retrieveCourseAnswer,
  type ChatbotDoc,
  type CohortAttemptSummary,
} from '../services/domainLogic.ts';
import { createNotification } from '../services/notifications.ts';

const router = Router();

/**
 * Helper: Re-evaluate module completion & whole-course completion + AUTO certificate issuance.
 * Rule (Section 9): Module is complete ONLY when:
 *   1. All required videos have been opened
 *   2. The designated gate assessment has been passed per Creator's gate_passing_percent
 * Simulations & optional materials NEVER contribute to formal progress!
 */
export function evaluateAndRecordCompletion(userId: string, courseId: string, moduleId: string): {
  moduleCompleted: boolean;
  courseCompleted: boolean;
  certificateIssued: boolean;
} {
  const course = db.prepare(`SELECT * FROM courses WHERE id = ?`).get(courseId) as {
    id: string;
    title: string;
    certificate_mode: string;
    gate_passing_percent: number;
  };
  const mod = db.prepare(`SELECT * FROM modules WHERE id = ?`).get(moduleId) as {
    id: string;
    gate_test_id: string | null;
  };

  // 1. Check all required non-removed videos opened
  const reqVideos = db
    .prepare(`SELECT id FROM videos WHERE module_id = ? AND is_required = 1 AND is_removed = 0`)
    .all(moduleId) as Array<{ id: string }>;

  const allVideosOpened = reqVideos.every((v) =>
    Boolean(
      db.prepare(`SELECT 1 FROM progress WHERE user_id = ? AND item_type = 'VIDEO' AND item_id = ?`).get(userId, v.id)
    )
  );

  // 2. Check designated gate assessment passed
  let gatePassed = true;
  if (mod.gate_test_id) {
    const sub = db
      .prepare(`
        SELECT s.score_percent
        FROM attempts a
        JOIN submissions s ON s.attempt_id = a.id
        WHERE a.user_id = ? AND a.parent_type = 'TEST' AND a.parent_id = ?
      `)
      .get(userId, mod.gate_test_id) as { score_percent: number } | undefined;
    gatePassed = Boolean(sub && sub.score_percent >= course.gate_passing_percent);
  }

  let moduleCompleted = false;
  let courseCompleted = false;
  let certificateIssued = false;

  if (allVideosOpened && gatePassed) {
    moduleCompleted = true;
    const existsMod = db
      .prepare(`SELECT 1 FROM completion_records WHERE user_id = ? AND course_id = ? AND module_id = ?`)
      .get(userId, courseId, moduleId);
    if (!existsMod) {
      db.prepare(`INSERT INTO completion_records (id, user_id, course_id, module_id, completed_at) VALUES (?, ?, ?, ?, ?)`).run(
        uid('cr'),
        userId,
        courseId,
        moduleId,
        nowIso()
      );
    }

    // Check if ALL published modules in the course are complete
    const pubMods = db
      .prepare(`SELECT id FROM modules WHERE course_id = ? AND status = 'PUBLISHED'`)
      .all(courseId) as Array<{ id: string }>;
    if (pubMods.length > 0) {
      const doneAll = pubMods.every((pm) =>
        Boolean(
          db.prepare(`SELECT 1 FROM completion_records WHERE user_id = ? AND course_id = ? AND module_id = ?`).get(userId, courseId, pm.id)
        )
      );
      if (doneAll) {
        courseCompleted = true;
        const existsCourse = db
          .prepare(`SELECT 1 FROM completion_records WHERE user_id = ? AND course_id = ? AND module_id IS NULL`)
          .get(userId, courseId);
        if (!existsCourse) {
          db.prepare(`INSERT INTO completion_records (id, user_id, course_id, module_id, completed_at) VALUES (?, ?, ?, NULL, ?)`).run(
            uid('cr'),
            userId,
            courseId,
            nowIso()
          );
        }

        // Issue certificate ONLY if mode is AUTO and no existing certificate exists
        // (never automatically replace an existing certificate!)
        const existingCert = db
          .prepare(`SELECT 1 FROM certificates WHERE user_id = ? AND course_id = ?`)
          .get(userId, courseId);
        if (!existingCert && course.certificate_mode === 'AUTO') {
          const ts = nowIso();
          db.prepare(`
            INSERT INTO certificates (id, certificate_hash, user_id, course_id, mode_issued, status, issued_by_id, issued_at, updated_at)
            VALUES (?, ?, ?, ?, 'AUTO', 'VALID', NULL, ?, ?)
          `).run(uid('cert'), generateCertificateHash(), userId, courseId, ts, ts);
          certificateIssued = true;
          createNotification({
            userId,
            title: `Certificate Issued: ${course.title}`,
            message: 'Congratulations! You completed all published modules and your verified certificate is ready to download.',
            type: 'CERTIFICATE',
            linkUrl: '/trainee/certificates',
          });
        }
      }
    }
  }

  return { moduleCompleted, courseCompleted, certificateIssued };
}

// TRAINEE DASHBOARD summary (Section 6)
router.get('/trainee/dashboard', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const userId = req.user!.id;

  const enrolledCourses = db.prepare(`
    SELECT c.id, c.code, c.title, c.category, c.difficulty, c.banner_url, c.status,
      (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id AND m.status = 'PUBLISHED') AS total_modules,
      (SELECT COUNT(*) FROM completion_records cr WHERE cr.course_id = c.id AND cr.user_id = ? AND cr.module_id IS NOT NULL) AS completed_modules
    FROM enrollments e
    JOIN courses c ON c.id = e.course_id
    WHERE e.trainee_id = ?
    ORDER BY e.enrolled_at DESC
  `).all(userId, userId);

  const upcomingTests = db.prepare(`
    SELECT t.id, t.title, t.deadline_at, t.time_limit_min, c.id AS course_id, c.code AS course_code, c.title AS course_title, 'TEST' AS kind
    FROM tests t
    JOIN modules m ON m.id = t.module_id
    JOIN courses c ON c.id = m.course_id
    JOIN enrollments e ON e.course_id = c.id AND e.trainee_id = ?
    WHERE t.is_removed = 0 AND m.status = 'PUBLISHED' AND t.deadline_enabled = 1 AND t.deadline_at IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.user_id = ? AND a.parent_type = 'TEST' AND a.parent_id = t.id AND a.status = 'SUBMITTED')
    UNION ALL
    SELECT ex.id, ex.title, ex.deadline_at, NULL AS time_limit_min, c.id AS course_id, c.code AS course_code, c.title AS course_title, 'EXERCISE' AS kind
    FROM exercises ex
    JOIN modules m ON m.id = ex.module_id
    JOIN courses c ON c.id = m.course_id
    JOIN enrollments e ON e.course_id = c.id AND e.trainee_id = ?
    WHERE ex.is_removed = 0 AND m.status = 'PUBLISHED' AND ex.deadline_enabled = 1 AND ex.deadline_at IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.user_id = ? AND a.parent_type = 'EXERCISE' AND a.parent_id = ex.id AND a.status = 'SUBMITTED')
    ORDER BY deadline_at ASC
    LIMIT 6
  `).all(userId, userId, userId, userId);

  const recentAnnouncements = db.prepare(`
    SELECT a.id, a.title, a.body, a.created_at, c.code AS course_code, c.title AS course_title
    FROM announcements a
    JOIN courses c ON c.id = a.course_id
    JOIN enrollments e ON e.course_id = c.id AND e.trainee_id = ?
    WHERE a.visibility = 'EVERYONE'
    ORDER BY a.created_at DESC
    LIMIT 5
  `).all(userId);

  const relevantOpportunities = db.prepare(`
    SELECT id, title, category, organization, deadline_at
    FROM opportunities
    WHERE is_archived = 0
    ORDER BY created_at DESC
    LIMIT 4
  `).all();

  const recentMaterials = db.prepare(`
    SELECT p.item_type, p.item_id, p.completed_at, c.code AS course_code, c.id AS course_id,
           COALESCE(v.title, ex.title, t.title) AS title
    FROM progress p
    JOIN courses c ON c.id = p.course_id
    LEFT JOIN videos v ON p.item_type = 'VIDEO' AND v.id = p.item_id
    LEFT JOIN exercises ex ON p.item_type = 'EXERCISE' AND ex.id = p.item_id
    LEFT JOIN tests t ON p.item_type = 'TEST' AND t.id = p.item_id
    WHERE p.user_id = ?
    ORDER BY p.completed_at DESC
    LIMIT 5
  `).all(userId);

  const notifications = db.prepare(`
    SELECT id, title, message, type, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 6
  `).all(userId);

  const certificatesCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM certificates WHERE user_id = ?`).get(userId) as { cnt: number }).cnt;

  res.json({
    enrolledCourses,
    upcomingDeadlines: upcomingTests,
    recentAnnouncements,
    relevantOpportunities,
    recentMaterials,
    notifications,
    certificatesCount,
  });
});

// VIDEO completion: completed immediately when trainee opens/starts it (NO watch-time tracking!)
router.post('/videos/:id/open', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const videoId = String(req.params.id);
  const vid = db.prepare(`
    SELECT v.id, v.module_id, m.course_id
    FROM videos v
    JOIN modules m ON m.id = v.module_id
    WHERE v.id = ? AND v.is_removed = 0 AND m.status = 'PUBLISHED'
  `).get(videoId) as { id: string; module_id: string; course_id: string } | undefined;

  if (!vid) {
    res.status(404).json({ error: 'Video not found.' });
    return;
  }
  if (!isEnrolledTrainee(req.user!.id, vid.course_id)) {
    res.status(403).json({ error: 'You must be enrolled in this course to access its videos.' });
    return;
  }

  db.prepare(`
    INSERT OR IGNORE INTO progress (id, user_id, course_id, module_id, item_type, item_id, completed_at)
    VALUES (?, ?, ?, ?, 'VIDEO', ?, ?)
  `).run(uid('pr'), req.user!.id, vid.course_id, vid.module_id, videoId, nowIso());

  const completion = evaluateAndRecordCompletion(req.user!.id, vid.course_id, vid.module_id);
  res.json({ ok: true, completed: true, ...completion });
});

// START Exercise / Test — issues authoritative server attempt_token
router.post('/assessments/:type/:id/start', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const type = String(req.params.type).toUpperCase();
  const parentId = String(req.params.id);
  if (type !== 'EXERCISE' && type !== 'TEST') {
    res.status(400).json({ error: 'Invalid assessment type.' });
    return;
  }
  const table = type === 'EXERCISE' ? 'exercises' : 'tests';
  const item = db.prepare(`
    SELECT a.*, m.course_id, m.id AS mod_id
    FROM ${table} a
    JOIN modules m ON m.id = a.module_id
    WHERE a.id = ? AND a.is_removed = 0 AND m.status = 'PUBLISHED'
  `).get(parentId) as Record<string, unknown> | undefined;

  if (!item) {
    res.status(404).json({ error: `${type} not found.` });
    return;
  }
  const courseId = String(item.course_id);
  if (!isEnrolledTrainee(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Enroll in the course to start this assessment.' });
    return;
  }

  let attempt = db.prepare(`SELECT * FROM attempts WHERE user_id = ? AND parent_type = ? AND parent_id = ?`).get(req.user!.id, type, parentId) as Record<string, unknown> | undefined;

  if (attempt && attempt.status === 'SUBMITTED') {
    res.status(409).json({ error: 'You have already submitted your one allowed attempt for this assessment.', alreadySubmitted: true });
    return;
  }

  const latestVersion = db.prepare(`SELECT * FROM assessment_versions WHERE parent_type = ? AND parent_id = ? ORDER BY version_number DESC LIMIT 1`).get(type, parentId) as Record<string, unknown> | undefined;
  if (!latestVersion) {
    res.status(500).json({ error: 'Assessment version missing.' });
    return;
  }

  if (!attempt) {
    const startedAt = nowIso();
    const expiresAt = type === 'TEST'
      ? new Date(Date.now() + Number(latestVersion.time_limit_min || item.time_limit_min || 15) * 60 * 1000).toISOString()
      : null;
    const token = crypto.randomBytes(20).toString('hex');
    const attId = uid('att');
    db.prepare(`
      INSERT INTO attempts (id, attempt_token, user_id, course_id, module_id, parent_type, parent_id, assessment_version_id, started_at, expires_at, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'STARTED')
    `).run(attId, token, req.user!.id, courseId, String(item.mod_id), type, parentId, String(latestVersion.id), startedAt, expiresAt);
    attempt = db.prepare(`SELECT * FROM attempts WHERE id = ?`).get(attId) as Record<string, unknown>;
  }

  // Return questions for the attempt's bound version — NEVER reveal correct_option_index!
  const questions = (db.prepare(`SELECT id, prompt, options_json, marks, order_index FROM questions WHERE assessment_version_id = ? ORDER BY order_index ASC`).all(String(attempt.assessment_version_id)) as Array<Record<string, unknown>>).map((q) => ({
    id: q.id,
    prompt: q.prompt,
    options: JSON.parse(String(q.options_json)) as string[],
    marks: q.marks,
    orderIndex: q.order_index,
  }));

  res.json({
    attemptToken: attempt.attempt_token,
    assessmentVersionId: attempt.assessment_version_id,
    versionNumber: latestVersion.version_number,
    startedAt: attempt.started_at,
    expiresAt: attempt.expires_at,
    deadlineEnabled: Boolean(item.deadline_enabled),
    deadlineAt: item.deadline_at,
    title: item.title,
    description: item.description,
    totalMarks: latestVersion.total_marks,
    timeLimitMin: latestVersion.time_limit_min,
    questions,
  });
});

// SUBMIT Exercise / Test (supports idempotent offline queued submissions + version conflict detection!)
router.post('/assessments/:type/:id/submit', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const type = String(req.params.type).toUpperCase();
  const parentId = String(req.params.id);
  const { attemptToken, assessmentVersionId, answers } = req.body as {
    attemptToken?: string;
    assessmentVersionId?: string;
    answers?: Array<{ questionId: string; selectedOptionIndex: number | null; timeSpentSec?: number }>;
  };

  if (!attemptToken || !Array.isArray(answers)) {
    res.status(400).json({ error: 'Valid attemptToken and answers array are required.' });
    return;
  }

  const attempt = db.prepare(`SELECT * FROM attempts WHERE attempt_token = ? AND user_id = ? AND parent_type = ? AND parent_id = ?`).get(
    attemptToken, req.user!.id, type, parentId
  ) as Record<string, unknown> | undefined;

  if (!attempt) {
    res.status(404).json({ error: 'Invalid or unauthorized attempt token.' });
    return;
  }

  // Idempotent return if already submitted (safe for offline retry!)
  if (attempt.status === 'SUBMITTED') {
    const existingSub = db.prepare(`SELECT * FROM submissions WHERE attempt_id = ?`).get(String(attempt.id));
    res.json({ ok: true, idempotentDuplicate: true, status: 'SUBMITTED', submission: existingSub });
    return;
  }

  // Offline version conflict detection (Section 20)!
  // If assessment was updated by Creator approval while trainee was offline, do NOT silently submit stale content!
  if (assessmentVersionId && assessmentVersionId !== String(attempt.assessment_version_id)) {
    res.status(409).json({
      conflict: true,
      status: 'CONFLICT',
      error: 'This assessment was updated to a newer approved version while you were offline. Review the updated questions before submitting.',
      currentVersionId: attempt.assessment_version_id,
      submittedVersionId: assessmentVersionId,
    });
    return;
  }

  const table = type === 'EXERCISE' ? 'exercises' : 'tests';
  const item = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(parentId) as Record<string, unknown>;
  const course = db.prepare(`SELECT gate_passing_percent FROM courses WHERE id = ?`).get(String(attempt.course_id)) as { gate_passing_percent: number };
  const questions = db.prepare(`SELECT * FROM questions WHERE assessment_version_id = ? ORDER BY order_index`).all(String(attempt.assessment_version_id)) as Array<{
    id: string;
    prompt: string;
    options_json: string;
    correct_option_index: number;
    marks: number;
    explanation: string;
    order_index: number;
  }>;

  // Exercise rule: ALL questions must be answered to mark complete (correct answers NOT required)
  if (type === 'EXERCISE') {
    const answerMap = new Map(answers.map((a) => [a.questionId, a.selectedOptionIndex]));
    const unanswered = questions.filter((q) => answerMap.get(q.id) === undefined || answerMap.get(q.id) === null);
    if (unanswered.length > 0) {
      res.status(400).json({ error: 'All questions must be answered to submit this exercise.' });
      return;
    }
  }

  const submittedAt = nowIso();
  const isLate = Boolean(item.deadline_enabled && item.deadline_at && new Date(submittedAt).getTime() > new Date(String(item.deadline_at)).getTime());

  let scoreMarks = 0;
  let totalMarks = 0;
  const feedback: Array<Record<string, unknown>> = [];

  withTransaction(() => {
    const answerMap = new Map(answers.map((a) => [a.questionId, a]));

    for (const q of questions) {
      totalMarks += q.marks;
      const incoming = answerMap.get(q.id);
      const selected = incoming && typeof incoming.selectedOptionIndex === 'number' ? incoming.selectedOptionIndex : null;
      const timeSec = incoming && typeof incoming.timeSpentSec === 'number' ? Math.max(0, Math.round(incoming.timeSpentSec)) : 0;
      const isCorrect = selected === q.correct_option_index;
      if (isCorrect) scoreMarks += q.marks;

      db.prepare(`
        INSERT OR REPLACE INTO answers (id, attempt_id, question_id, selected_option_index, time_spent_sec, is_correct)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(uid('ans'), String(attempt.id), q.id, selected, timeSec, isCorrect ? 1 : 0);

      feedback.push({
        questionId: q.id,
        prompt: q.prompt,
        selectedOptionIndex: selected,
        correctOptionIndex: q.correct_option_index,
        isCorrect,
        explanation: q.explanation,
        timeSpentSec: timeSec,
      });
    }

    const scorePercent = totalMarks > 0 ? Math.round((scoreMarks / totalMarks) * 1000) / 10 : 0;
    const passed = type === 'EXERCISE' ? true : scorePercent >= course.gate_passing_percent;

    db.prepare(`UPDATE attempts SET status = 'SUBMITTED' WHERE id = ?`).run(String(attempt.id));
    db.prepare(`
      INSERT INTO submissions (id, attempt_id, user_id, assessment_version_id, score_marks, total_marks, score_percent, is_late, passed, submitted_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uid('sub'), String(attempt.id), req.user!.id, String(attempt.assessment_version_id), scoreMarks, totalMarks, scorePercent, isLate ? 1 : 0, passed ? 1 : 0, submittedAt);

    db.prepare(`
      INSERT OR IGNORE INTO progress (id, user_id, course_id, module_id, item_type, item_id, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(uid('pr'), req.user!.id, String(attempt.course_id), String(attempt.module_id), type, parentId, submittedAt);
  });

  const scorePercent = totalMarks > 0 ? Math.round((scoreMarks / totalMarks) * 1000) / 10 : 0;
  const passed = type === 'EXERCISE' ? true : scorePercent >= course.gate_passing_percent;
  const completion = evaluateAndRecordCompletion(req.user!.id, String(attempt.course_id), String(attempt.module_id));

  res.json({
    ok: true,
    status: 'SUBMITTED',
    scoreMarks,
    totalMarks,
    scorePercent,
    passed,
    isLate,
    gatePassingPercent: course.gate_passing_percent,
    feedback,
    ...completion,
  });
});

// RESULT viewer (preserves original submitted version!)
router.get('/assessments/:type/:id/result', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const type = String(req.params.type).toUpperCase();
  const parentId = String(req.params.id);

  const attempt = db.prepare(`
    SELECT a.*, s.score_marks, s.total_marks, s.score_percent, s.is_late, s.passed, s.submitted_at, av.version_number
    FROM attempts a
    JOIN submissions s ON s.attempt_id = a.id
    JOIN assessment_versions av ON av.id = a.assessment_version_id
    WHERE a.user_id = ? AND a.parent_type = ? AND a.parent_id = ? AND a.status = 'SUBMITTED'
  `).get(req.user!.id, type, parentId) as Record<string, unknown> | undefined;

  if (!attempt) {
    res.status(404).json({ error: 'No submitted attempt found.' });
    return;
  }

  const questions = (db.prepare(`
    SELECT q.id, q.prompt, q.options_json, q.correct_option_index, q.marks, q.explanation, q.order_index,
           ans.selected_option_index, ans.time_spent_sec, ans.is_correct
    FROM questions q
    LEFT JOIN answers ans ON ans.question_id = q.id AND ans.attempt_id = ?
    WHERE q.assessment_version_id = ?
    ORDER BY q.order_index ASC
  `).all(String(attempt.id), String(attempt.assessment_version_id)) as Array<Record<string, unknown>>).map((q) => ({
    ...q,
    options: JSON.parse(String(q.options_json)),
  }));

  res.json({ attempt, questions });
});

// PER-QUESTION TIME ANALYTICS (Section 10 — Recharts cohorts)
router.get('/tests/:id/analytics', requireAuth, requireRole('TRAINEE', 'COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const testId = String(req.params.id);
  const test = db.prepare(`
    SELECT t.id, t.title, m.course_id, c.avg_cohort_band_pp, c.high_score_top_percent
    FROM tests t
    JOIN modules m ON m.id = t.module_id
    JOIN courses c ON c.id = m.course_id
    WHERE t.id = ?
  `).get(testId) as { id: string; title: string; course_id: string; avg_cohort_band_pp: number; high_score_top_percent: number } | undefined;

  if (!test) {
    res.status(404).json({ error: 'Test not found.' });
    return;
  }

  const attemptRows = db.prepare(`
    SELECT a.id AS attempt_id, a.user_id, s.score_percent
    FROM attempts a
    JOIN submissions s ON s.attempt_id = a.id
    WHERE a.parent_type = 'TEST' AND a.parent_id = ? AND a.status = 'SUBMITTED'
  `).all(testId) as Array<{ attempt_id: string; user_id: string; score_percent: number }>;

  const attempts: CohortAttemptSummary[] = attemptRows.map((ar) => {
    const ansRows = db.prepare(`
      SELECT ans.question_id, q.order_index, ans.time_spent_sec, ans.is_correct
      FROM answers ans
      JOIN questions q ON q.id = ans.question_id
      WHERE ans.attempt_id = ?
      ORDER BY q.order_index ASC
    `).all(ar.attempt_id) as Array<{ question_id: string; order_index: number; time_spent_sec: number; is_correct: number }>;
    return {
      userId: ar.user_id,
      scorePercent: ar.score_percent,
      answers: ansRows.map((r) => ({
        questionId: r.question_id,
        orderIndex: r.order_index,
        timeSpentSec: r.time_spent_sec,
        isCorrect: Boolean(r.is_correct),
      })),
    };
  });

  // For trainers viewing analytics without an attempt of their own, anchor on the median/first attempt label
  const targetUserId = req.user!.role === 'TRAINEE' ? req.user!.id : (attempts[0]?.userId ?? req.user!.id);
  const analytics = computeQuestionTimeAnalytics({
    currentUserId: targetUserId,
    attempts,
    bandPp: test.avg_cohort_band_pp,
    topPercent: test.high_score_top_percent,
  });

  res.json({ testTitle: test.title, ...analytics });
});

// OFFLINE BUNDLE for IndexedDB caching (authorized syllabus, notes, study materials only!)
router.get('/courses/:id/offline-bundle', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  if (!isEnrolledTrainee(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only enrolled trainees may cache course materials offline.' });
    return;
  }
  const course = db.prepare(`SELECT id, code, title, description, objectives, prerequisites, updated_at FROM courses WHERE id = ?`).get(courseId);
  const modules = db.prepare(`SELECT id, title, description, objectives, order_index, updated_at FROM modules WHERE course_id = ? AND status = 'PUBLISHED' ORDER BY order_index`).all(courseId) as Array<Record<string, unknown>>;
  const enriched = modules.map((m) => ({
    ...m,
    studyMaterials: db.prepare(`SELECT id, title, description, content_text, version FROM study_materials WHERE module_id = ? AND is_removed = 0`).all(String(m.id)),
  }));
  const chatbotDocs = db.prepare(`SELECT id, source_type, title, content, tags FROM chatbot_source_content WHERE course_id = ?`).all(courseId);
  res.json({ cachedAt: nowIso(), course, modules: enriched, chatbotDocs });
});

// COURSE-SPECIFIC LEARNING CHATBOT (Section 19)
// Local deterministic TF-IDF retrieval — NO external AI APIs!
// STRICTLY restricted to enrolled TRAINEES only (blocked for Trainers & Admin!).
// Conversations are ephemeral (never stored in DB).
router.post('/courses/:id/chatbot', requireAuth, (req: AuthRequest, res) => {
  if (req.user!.role !== 'TRAINEE') {
    res.status(403).json({
      error: 'The course-specific learning assistant is restricted strictly to enrolled Trainees.',
    });
    return;
  }
  const courseId = String(req.params.id);
  if (!isEnrolledTrainee(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Enroll in this course to use the learning assistant.' });
    return;
  }

  const query = String(req.body?.query || '').trim();
  if (!query) {
    res.status(400).json({ error: 'Please enter a question.' });
    return;
  }

  // Pull curated chatbot source docs + published modules + active study materials
  const curated = db.prepare(`SELECT id, source_type AS sourceType, title, content, tags FROM chatbot_source_content WHERE course_id = ?`).all(courseId) as unknown as ChatbotDoc[];
  const modDocs = (db.prepare(`SELECT id, title, description, objectives FROM modules WHERE course_id = ? AND status = 'PUBLISHED'`).all(courseId) as Array<{ id: string; title: string; description: string; objectives: string }>).map((m) => ({
    id: m.id,
    sourceType: 'MODULE',
    title: m.title,
    content: `${m.description} Learning objectives: ${m.objectives}`,
    tags: m.title.toLowerCase(),
  }));
  const matDocs = (db.prepare(`SELECT sm.id, sm.title, sm.content_text FROM study_materials sm JOIN modules m ON m.id = sm.module_id WHERE m.course_id = ? AND m.status = 'PUBLISHED' AND sm.is_removed = 0`).all(courseId) as Array<{ id: string; title: string; content_text: string }>).map((s) => ({
    id: s.id,
    sourceType: 'NOTE',
    title: s.title,
    content: s.content_text,
    tags: s.title.toLowerCase(),
  }));

  const result = retrieveCourseAnswer(query, [...curated, ...modDocs, ...matDocs]);
  res.json({
    ephemeral: true,
    retrievalMethod: 'LOCAL_TF_IDF',
    ...result,
  });
});

export default router;
