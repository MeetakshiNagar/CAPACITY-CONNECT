import { Router } from 'express';
import { z } from 'zod';
import { db, uid, nowIso, withTransaction } from '../db/database.ts';
import {
  attachOptionalUser,
  getCourseIdForModule,
  isAssignedCreator,
  isAssignedMentor,
  isEnrolledTrainee,
  requireAuth,
  requireRole,
  type AuthRequest,
} from '../middleware/auth.ts';
import {
  isAllowedSimulationUrl,
  sanitizeSafeHttpUrl,
} from '../services/domainLogic.ts';
import {
  createNotification,
  notifyCourseCreators,
  notifyCourseMentors,
  notifyEnrolledTrainees,
} from '../services/notifications.ts';

const router = Router();

/**
 * Public course listing for landing page — exposes public metadata ONLY.
 */
router.get('/public', (_req, res) => {
  const rows = db
    .prepare(`
      SELECT id, code, title, description, category, difficulty, objectives, prerequisites, banner_url, status,
        (SELECT COUNT(*) FROM modules m WHERE m.course_id = courses.id AND m.status = 'PUBLISHED') AS published_module_count,
        (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = courses.id) AS enrollment_count
      FROM courses
      WHERE status = 'PUBLISHED'
      ORDER BY created_at DESC
    `)
    .all();
  res.json({ courses: rows });
});

/**
 * Available Courses for TRAINEE: every published, non-archived course.
 * Filter strictly: ALL | ENROLLED | NOT_ENROLLED.
 * Enrolled courses MUST remain visible with isEnrolled = true.
 */
router.get('/catalogue', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const filter = String(req.query.filter || 'ALL').toUpperCase();
  const rows = db
    .prepare(`
      SELECT c.id, c.code, c.title, c.description, c.category, c.difficulty, c.objectives, c.prerequisites,
             c.banner_url, c.status, c.certificate_mode, c.gate_passing_percent,
             (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id AND m.status = 'PUBLISHED') AS module_count,
             EXISTS(SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.trainee_id = ?) AS is_enrolled
      FROM courses c
      WHERE c.status = 'PUBLISHED'
      ORDER BY c.created_at DESC
    `)
    .all(req.user!.id) as Array<Record<string, unknown>>;

  const mapped = rows.map((r) => ({
    ...r,
    isEnrolled: Boolean(r.is_enrolled),
  }));

  const filtered =
    filter === 'ENROLLED'
      ? mapped.filter((c) => c.isEnrolled)
      : filter === 'NOT_ENROLLED'
      ? mapped.filter((c) => !c.isEnrolled)
      : mapped;

  res.json({ courses: filtered, counts: { all: mapped.length, enrolled: mapped.filter((c) => c.isEnrolled).length, notEnrolled: mapped.filter((c) => !c.isEnrolled).length } });
});

/**
 * Enrolled Courses workspace for TRAINEE (includes retained archived courses!).
 */
router.get('/enrolled', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const rows = db
    .prepare(`
      SELECT c.id, c.code, c.title, c.description, c.category, c.difficulty, c.banner_url, c.status, c.certificate_mode, c.gate_passing_percent,
             e.enrolled_at,
             (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id AND m.status = 'PUBLISHED') AS total_modules,
             (SELECT COUNT(*) FROM completion_records cr WHERE cr.course_id = c.id AND cr.user_id = ? AND cr.module_id IS NOT NULL) AS completed_modules
      FROM enrollments e
      JOIN courses c ON c.id = e.course_id
      WHERE e.trainee_id = ?
      ORDER BY e.enrolled_at DESC
    `)
    .all(req.user!.id, req.user!.id);
  res.json({ courses: rows });
});

/**
 * Immediate enrollment (NO trainer approval required).
 * Archived courses cannot accept new enrollments.
 */
router.post('/:id/enroll', requireAuth, requireRole('TRAINEE'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  const course = db.prepare(`SELECT id, title, status FROM courses WHERE id = ?`).get(courseId) as
    | { id: string; title: string; status: string }
    | undefined;

  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  if (course.status === 'ARCHIVED') {
    res.status(400).json({ error: 'Archived courses cannot accept new enrollments.' });
    return;
  }
  if (course.status !== 'PUBLISHED') {
    res.status(400).json({ error: 'This course is not yet published for enrollment.' });
    return;
  }

  const existing = db.prepare(`SELECT id FROM enrollments WHERE course_id = ? AND trainee_id = ?`).get(courseId, req.user!.id);
  if (existing) {
    res.json({ enrolled: true, alreadyEnrolled: true, courseId });
    return;
  }

  withTransaction(() => {
    db.prepare(`INSERT INTO enrollments (id, course_id, trainee_id, enrolled_at) VALUES (?, ?, ?, ?)`).run(
      uid('enr'),
      courseId,
      req.user!.id,
      nowIso()
    );
    createNotification({
      userId: req.user!.id,
      title: `Enrolled in ${course.title}`,
      message: 'Immediate enrollment confirmed. You now have access to the course learning workspace.',
      type: 'ENROLLMENT',
      linkUrl: `/trainee/course/${courseId}`,
    });
    notifyCourseMentors(
      courseId,
      `New Trainee Enrolled`,
      `${req.user!.fullName} enrolled in ${course.title}.`,
      'ENROLLMENT',
      `/mentor/course/${courseId}`
    );
  });

  res.status(201).json({ enrolled: true, courseId });
});

/**
 * Managed courses for COURSE_CREATOR and COURSE_MENTOR.
 */
router.get('/managed', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const isCreator = req.user!.role === 'COURSE_CREATOR';
  const rows = isCreator
    ? db
        .prepare(`
          SELECT c.*,
            (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS enrollment_count,
            (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id AND m.status = 'PUBLISHED') AS published_modules,
            (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id AND m.status = 'DRAFT') AS draft_modules,
            (SELECT COUNT(*) FROM content_modification_proposals p WHERE p.course_id = c.id AND p.status = 'PENDING') AS pending_proposals
          FROM courses c
          JOIN course_creator_assignments cca ON cca.course_id = c.id
          WHERE cca.creator_id = ?
          ORDER BY c.created_at DESC
        `)
        .all(req.user!.id)
    : db
        .prepare(`
          SELECT c.*,
            (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS enrollment_count,
            (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id AND m.status = 'PUBLISHED') AS published_modules,
            (SELECT COUNT(*) FROM modules m WHERE m.course_id = c.id AND m.status = 'DRAFT') AS draft_modules,
            (SELECT COUNT(*) FROM content_modification_proposals p WHERE p.course_id = c.id AND p.status = 'PENDING') AS pending_proposals
          FROM courses c
          JOIN course_mentor_assignments cma ON cma.course_id = c.id
          WHERE cma.mentor_id = ?
          ORDER BY c.created_at DESC
        `)
        .all(req.user!.id);

  res.json({ courses: rows });
});

/**
 * Course Details endpoint — strictly gates internal modules, videos, exercises, tests, simulations,
 * and study materials to enrolled trainees, assigned creator, or assigned mentor!
 */
router.get('/:id/details', attachOptionalUser, (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  const course = db.prepare(`SELECT * FROM courses WHERE id = ?`).get(courseId) as Record<string, unknown> | undefined;
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  const user = req.user;
  const enrolled = user?.role === 'TRAINEE' ? isEnrolledTrainee(user.id, courseId) : false;
  const assignedCreator = user?.role === 'COURSE_CREATOR' ? isAssignedCreator(user.id, courseId) : false;
  const assignedMentor = user?.role === 'COURSE_MENTOR' ? isAssignedMentor(user.id, courseId) : false;
  const isAdmin = user?.role === 'ADMIN';

  const canViewInternal = enrolled || assignedCreator || assignedMentor;

  if (!canViewInternal && course.status === 'DRAFT') {
    res.status(403).json({ error: 'Access denied to unpublished draft course.' });
    return;
  }

  const creators = db
    .prepare(`SELECT u.id, u.full_name, u.email FROM users u JOIN course_creator_assignments cca ON cca.creator_id = u.id WHERE cca.course_id = ?`)
    .all(courseId);
  const mentors = db
    .prepare(`SELECT u.id, u.full_name, u.email FROM users u JOIN course_mentor_assignments cma ON cma.mentor_id = u.id WHERE cma.course_id = ?`)
    .all(courseId);

  const publicCourse = {
    id: course.id,
    code: course.code,
    title: course.title,
    description: course.description,
    category: course.category,
    difficulty: course.difficulty,
    objectives: course.objectives,
    prerequisites: course.prerequisites,
    banner_url: course.banner_url,
    status: course.status,
    certificate_mode: course.certificate_mode,
    gate_passing_percent: course.gate_passing_percent,
    avg_cohort_band_pp: course.avg_cohort_band_pp,
    high_score_top_percent: course.high_score_top_percent,
    creators,
    mentors,
    isEnrolled: enrolled,
    canManageAsCreator: assignedCreator,
    canManageAsMentor: assignedMentor,
    isReadOnlyOversight: isAdmin,
  };

  if (!canViewInternal) {
    // Public details ONLY — no internal modules, videos, exercises, tests, simulations, or materials!
    res.json({
      course: publicCourse,
      accessLevel: 'PUBLIC_ONLY',
      modules: [],
      simulations: [],
      optionalMaterials: [],
    });
    return;
  }

  const moduleRows = db
    .prepare(
      assignedCreator || assignedMentor
        ? `SELECT * FROM modules WHERE course_id = ? AND status != 'REMOVED' ORDER BY order_index ASC`
        : `SELECT * FROM modules WHERE course_id = ? AND status = 'PUBLISHED' ORDER BY order_index ASC`
    )
    .all(courseId) as Array<Record<string, unknown>>;

  // Trainee completion/progress lookup
  const completedItems = enrolled && user
    ? new Set(
        (db.prepare(`SELECT item_type || ':' || item_id AS key FROM progress WHERE user_id = ? AND course_id = ?`).all(user.id, courseId) as Array<{ key: string }>).map(
          (r) => r.key
        )
      )
    : new Set<string>();

  const completedModules = enrolled && user
    ? new Set(
        (db.prepare(`SELECT module_id FROM completion_records WHERE user_id = ? AND course_id = ? AND module_id IS NOT NULL`).all(user.id, courseId) as Array<{ module_id: string }>).map(
          (r) => r.module_id
        )
      )
    : new Set<string>();

  const modules = moduleRows.map((m) => {
    const modId = String(m.id);
    const videos = (db.prepare(`SELECT * FROM videos WHERE module_id = ? AND is_removed = 0 ORDER BY created_at ASC`).all(modId) as Array<Record<string, unknown>>).map((v) => ({
      ...v,
      completed: completedItems.has(`VIDEO:${v.id}`),
    }));
    const studyMaterials = db.prepare(`SELECT * FROM study_materials WHERE module_id = ? AND is_removed = 0 ORDER BY created_at ASC`).all(modId);
    const exercises = (db.prepare(`SELECT * FROM exercises WHERE module_id = ? AND is_removed = 0 ORDER BY created_at ASC`).all(modId) as Array<Record<string, unknown>>).map((ex) => {
      const attempt = enrolled && user
        ? (db.prepare(`SELECT a.status, s.score_marks, s.total_marks, s.score_percent, s.passed, s.is_late, s.submitted_at FROM attempts a LEFT JOIN submissions s ON s.attempt_id = a.id WHERE a.user_id = ? AND a.parent_type = 'EXERCISE' AND a.parent_id = ?`).get(user.id, String(ex.id)) as Record<string, unknown> | undefined)
        : undefined;
      return { ...ex, completed: completedItems.has(`EXERCISE:${ex.id}`), myAttempt: attempt ?? null };
    });
    const tests = (db.prepare(`SELECT * FROM tests WHERE module_id = ? AND is_removed = 0 ORDER BY created_at ASC`).all(modId) as Array<Record<string, unknown>>).map((t) => {
      const attempt = enrolled && user
        ? (db.prepare(`SELECT a.status, a.attempt_token, a.expires_at, s.score_marks, s.total_marks, s.score_percent, s.passed, s.is_late, s.submitted_at FROM attempts a LEFT JOIN submissions s ON s.attempt_id = a.id WHERE a.user_id = ? AND a.parent_type = 'TEST' AND a.parent_id = ?`).get(user.id, String(t.id)) as Record<string, unknown> | undefined)
        : undefined;
      return { ...t, completed: completedItems.has(`TEST:${t.id}`), myAttempt: attempt ?? null };
    });

    return {
      ...m,
      isCompleted: completedModules.has(modId),
      videos,
      studyMaterials,
      exercises,
      tests,
    };
  });

  const simulations = db.prepare(`SELECT * FROM simulations WHERE course_id = ? ORDER BY created_at ASC`).all(courseId);
  const optionalMaterials = db.prepare(`SELECT * FROM optional_materials WHERE course_id = ? ORDER BY created_at ASC`).all(courseId);
  const courseCompleted = enrolled && user
    ? Boolean(db.prepare(`SELECT 1 FROM completion_records WHERE user_id = ? AND course_id = ? AND module_id IS NULL`).get(user.id, courseId))
    : false;

  res.json({
    course: publicCourse,
    accessLevel: assignedCreator ? 'CREATOR' : assignedMentor ? 'MENTOR' : 'ENROLLED_TRAINEE',
    courseCompleted,
    modules,
    simulations,
    optionalMaterials,
  });
});

// COURSE CREATOR ONLY: Create course
const createCourseSchema = z.object({
  code: z.string().min(2).max(24),
  title: z.string().min(4).max(160),
  description: z.string().max(2000).optional().default(''),
  category: z.string().min(2).max(80),
  difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']),
  objectives: z.string().min(5).max(1500),
  prerequisites: z.string().max(1000).default('None'),
  bannerUrl: z.string().max(500).optional(),
  certificateMode: z.enum(['AUTO', 'EXTERNAL_UPLOAD']).default('AUTO'),
  gatePassingPercent: z.number().int().min(1).max(100).default(60),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED'),
});

router.post('/', requireAuth, requireRole('COURSE_CREATOR'), (req: AuthRequest, res) => {
  const parsed = createCourseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid course fields.', details: parsed.error.flatten().fieldErrors });
    return;
  }
  const code = parsed.data.code.trim().toUpperCase();
  if (db.prepare(`SELECT 1 FROM courses WHERE code = ?`).get(code)) {
    res.status(409).json({ error: `Course code ${code} already exists.` });
    return;
  }

  const id = uid('crs');
  const ts = nowIso();
  const safeBanner = sanitizeSafeHttpUrl(parsed.data.bannerUrl) ?? '/src/assets/images/course_synoptic_weather_1798133612725.jpg';

  withTransaction(() => {
    db.prepare(`
      INSERT INTO courses (id, code, title, description, category, difficulty, objectives, prerequisites, banner_url, status, certificate_mode, gate_passing_percent, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, code, parsed.data.title.trim(), parsed.data.description.trim(), parsed.data.category.trim(),
      parsed.data.difficulty, parsed.data.objectives.trim(), parsed.data.prerequisites.trim(),
      safeBanner, parsed.data.status, parsed.data.certificateMode, parsed.data.gatePassingPercent, ts, ts
    );
    db.prepare(`INSERT INTO course_creator_assignments (id, course_id, creator_id, assigned_at) VALUES (?, ?, ?, ?)`).run(uid('ca'), id, req.user!.id, ts);
  });

  res.status(201).json({ id, code });
});

// COURSE CREATOR ONLY: Edit course metadata, gate passing criteria, certificate mode (applies ONLY to future completions!)
const updateCourseSchema = z.object({
  title: z.string().min(4).max(160).optional(),
  description: z.string().max(2000).optional(),
  category: z.string().min(2).max(80).optional(),
  difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']).optional(),
  objectives: z.string().min(5).max(1500).optional(),
  prerequisites: z.string().max(1000).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  certificateMode: z.enum(['AUTO', 'EXTERNAL_UPLOAD']).optional(),
  gatePassingPercent: z.number().int().min(1).max(100).optional(),
  avgCohortBandPp: z.number().int().min(1).max(50).optional(),
  highScoreTopPercent: z.number().int().min(1).max(25).optional(),
});

router.patch('/:id', requireAuth, requireRole('COURSE_CREATOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  if (!isAssignedCreator(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only the assigned Course Creator can modify this course.' });
    return;
  }
  const parsed = updateCourseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid course update payload.' });
    return;
  }

  const current = db.prepare(`SELECT * FROM courses WHERE id = ?`).get(courseId) as Record<string, unknown>;
  if (!current) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  db.prepare(`
    UPDATE courses
    SET title = ?, description = ?, category = ?, difficulty = ?, objectives = ?, prerequisites = ?,
        status = ?, certificate_mode = ?, gate_passing_percent = ?, avg_cohort_band_pp = ?, high_score_top_percent = ?, updated_at = ?
    WHERE id = ?
  `).run(
    String(parsed.data.title ?? current.title),
    parsed.data.description !== undefined ? parsed.data.description.trim() : String(current.description),
    String(parsed.data.category ?? current.category),
    String(parsed.data.difficulty ?? current.difficulty),
    String(parsed.data.objectives ?? current.objectives),
    String(parsed.data.prerequisites ?? current.prerequisites),
    String(parsed.data.status ?? current.status),
    String(parsed.data.certificateMode ?? current.certificate_mode),
    Number(parsed.data.gatePassingPercent ?? current.gate_passing_percent),
    Number(parsed.data.avgCohortBandPp ?? current.avg_cohort_band_pp),
    Number(parsed.data.highScoreTopPercent ?? current.high_score_top_percent),
    nowIso(),
    courseId
  );

  // Note: Existing certificates retain original mode_issued; mode changes affect ONLY future completions!
  res.json({ ok: true, note: parsed.data.certificateMode ? 'Certificate mode updated for future completions only. Previously issued certificates are retained.' : undefined });
});

// COURSE CREATOR ONLY: Assign / unassign Mentors
router.get('/:id/mentors/available', requireAuth, requireRole('COURSE_CREATOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  if (!isAssignedCreator(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  const mentors = db
    .prepare(`
      SELECT u.id, u.full_name, u.email, tp.designation, tp.approval_status,
             EXISTS(SELECT 1 FROM course_mentor_assignments cma WHERE cma.course_id = ? AND cma.mentor_id = u.id) AS is_assigned
      FROM users u
      LEFT JOIN trainer_profiles tp ON tp.user_id = u.id
      WHERE u.role = 'COURSE_MENTOR' AND u.is_active = 1
    `)
    .all(courseId);
  res.json({ mentors });
});

router.post('/:id/mentors', requireAuth, requireRole('COURSE_CREATOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  if (!isAssignedCreator(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only the assigned Course Creator can assign Mentors.' });
    return;
  }
  const mentorId = String(req.body?.mentorId || '');
  const mentor = db
    .prepare(`
      SELECT u.id, u.full_name, tp.approval_status
      FROM users u
      LEFT JOIN trainer_profiles tp ON tp.user_id = u.id
      WHERE u.id = ? AND u.role = 'COURSE_MENTOR' AND u.is_active = 1
    `)
    .get(mentorId) as { id: string; full_name: string; approval_status: string | null } | undefined;

  if (!mentor) {
    res.status(404).json({ error: 'Mentor account not found.' });
    return;
  }
  if (mentor.approval_status !== 'APPROVED') {
    res.status(400).json({ error: 'Only approved trainer accounts may be assigned to a course.' });
    return;
  }

  db.prepare(`INSERT OR IGNORE INTO course_mentor_assignments (id, course_id, mentor_id, assigned_at) VALUES (?, ?, ?, ?)`).run(uid('ma'), courseId, mentorId, nowIso());
  const course = db.prepare(`SELECT title FROM courses WHERE id = ?`).get(courseId) as { title: string };
  createNotification({
    userId: mentorId,
    title: `Assigned as Mentor: ${course.title}`,
    message: `${req.user!.fullName} assigned you as a Course Mentor.`,
    type: 'MENTOR_ASSIGNMENT',
    linkUrl: `/mentor/course/${courseId}`,
  });
  res.status(201).json({ ok: true });
});

router.delete('/:id/mentors/:mentorId', requireAuth, requireRole('COURSE_CREATOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  if (!isAssignedCreator(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only the assigned Course Creator can remove Mentors.' });
    return;
  }
  db.prepare(`DELETE FROM course_mentor_assignments WHERE course_id = ? AND mentor_id = ?`).run(courseId, String(req.params.mentorId));
  res.json({ ok: true });
});

// COURSE CREATOR: Monitor mentor activity & trainee performance
router.get('/:id/performance', requireAuth, requireRole('COURSE_CREATOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  if (!isAssignedCreator(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  const enrollments = db.prepare(`
    SELECT u.id, u.full_name, u.email, e.enrolled_at,
      (SELECT COUNT(*) FROM completion_records cr WHERE cr.course_id = ? AND cr.user_id = u.id AND cr.module_id IS NOT NULL) AS completed_modules,
      (SELECT COUNT(*) FROM modules m WHERE m.course_id = ? AND m.status = 'PUBLISHED') AS total_modules,
      (SELECT ROUND(AVG(s.score_percent), 1) FROM submissions s JOIN attempts a ON a.id = s.attempt_id WHERE a.course_id = ? AND a.user_id = u.id AND a.parent_type = 'TEST') AS avg_test_score
    FROM enrollments e
    JOIN users u ON u.id = e.trainee_id
    WHERE e.course_id = ?
    ORDER BY e.enrolled_at DESC
  `).all(courseId, courseId, courseId, courseId);

  const mentors = db.prepare(`
    SELECT u.id, u.full_name, u.email,
      (SELECT COUNT(*) FROM modules m WHERE m.course_id = ? AND m.created_by_id = u.id) AS modules_created,
      (SELECT COUNT(*) FROM content_modification_proposals p WHERE p.course_id = ? AND p.mentor_id = u.id) AS proposals_submitted,
      (SELECT COUNT(*) FROM deadline_change_logs d WHERE d.mentor_id = u.id) AS deadline_updates,
      (SELECT COUNT(*) FROM corrective_actions ca JOIN issues i ON i.id = ca.issue_id WHERE i.course_id = ? AND ca.actor_id = u.id) AS corrective_actions_taken
    FROM course_mentor_assignments cma
    JOIN users u ON u.id = cma.mentor_id
    WHERE cma.course_id = ?
  `).all(courseId, courseId, courseId, courseId);

  res.json({ trainees: enrollments, mentors });
});

// COURSE MENTOR ONLY: Create new module (starts DRAFT — NOT automatically visible to trainees!)
router.post('/:id/modules', requireAuth, requireRole('COURSE_MENTOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  if (!isAssignedMentor(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only assigned Course Mentors can add modules.' });
    return;
  }
  const schema = z.object({
    title: z.string().min(3).max(160),
    description: z.string().max(1500).optional().default(''),
    objectives: z.string().min(5).max(1200),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide valid module title and learning objectives.' });
    return;
  }

  const maxOrd = db.prepare(`SELECT COALESCE(MAX(order_index), 0) AS mx FROM modules WHERE course_id = ?`).get(courseId) as { mx: number };
  const id = uid('mod');
  const ts = nowIso();
  db.prepare(`
    INSERT INTO modules (id, course_id, title, description, objectives, order_index, status, created_by_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'DRAFT', ?, ?, ?)
  `).run(id, courseId, parsed.data.title.trim(), parsed.data.description.trim(), parsed.data.objectives.trim(), maxOrd.mx + 1, req.user!.id, ts, ts);

  res.status(201).json({ id, status: 'DRAFT' });
});

// COURSE MENTOR ONLY: Reorder modules independently
router.post('/:id/modules/reorder', requireAuth, requireRole('COURSE_MENTOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  if (!isAssignedMentor(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only assigned Course Mentors can reorder modules.' });
    return;
  }
  const orderedIds = Array.isArray(req.body?.orderedModuleIds) ? (req.body.orderedModuleIds as string[]) : [];
  withTransaction(() => {
    orderedIds.forEach((modId, idx) => {
      db.prepare(`UPDATE modules SET order_index = ?, updated_at = ? WHERE id = ? AND course_id = ?`).run(idx + 1, nowIso(), modId, courseId);
    });
  });
  res.json({ ok: true });
});

// COURSE MENTOR ONLY: Explicitly publish draft module
router.post('/modules/:moduleId/publish', requireAuth, requireRole('COURSE_MENTOR'), (req: AuthRequest, res) => {
  const moduleId = String(req.params.moduleId);
  const courseId = getCourseIdForModule(moduleId);
  if (!courseId || !isAssignedMentor(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only an assigned Mentor can publish this module.' });
    return;
  }
  const ts = nowIso();
  db.prepare(`UPDATE modules SET status = 'PUBLISHED', published_at = ?, updated_at = ? WHERE id = ?`).run(ts, ts, moduleId);
  res.json({ ok: true, status: 'PUBLISHED' });
});

// Module description/objectives edit:
// After publication -> ONLY Course Creator can edit! Mentor forbidden (403)!
router.patch('/modules/:moduleId/meta', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const moduleId = String(req.params.moduleId);
  const mod = db.prepare(`SELECT * FROM modules WHERE id = ?`).get(moduleId) as Record<string, unknown> | undefined;
  if (!mod) {
    res.status(404).json({ error: 'Module not found.' });
    return;
  }
  const courseId = String(mod.course_id);
  const isCreator = req.user!.role === 'COURSE_CREATOR' && isAssignedCreator(req.user!.id, courseId);
  const isMentor = req.user!.role === 'COURSE_MENTOR' && isAssignedMentor(req.user!.id, courseId);

  if (!isCreator && !isMentor) {
    res.status(403).json({ error: 'Not authorized for this course.' });
    return;
  }
  if (mod.status === 'PUBLISHED' && !isCreator) {
    res.status(403).json({ error: 'After publication, only the Course Creator may edit a module’s description or learning objectives.' });
    return;
  }

  db.prepare(`UPDATE modules SET title = ?, description = ?, objectives = ?, updated_at = ? WHERE id = ?`).run(
    String(req.body?.title ?? mod.title).trim(),
    String(req.body?.description ?? mod.description).trim(),
    String(req.body?.objectives ?? mod.objectives).trim(),
    nowIso(),
    moduleId
  );
  res.json({ ok: true });
});

// MENTOR: Add new video, study material, exercise, test
router.post('/modules/:moduleId/videos', requireAuth, requireRole('COURSE_MENTOR'), (req: AuthRequest, res) => {
  const moduleId = String(req.params.moduleId);
  const courseId = getCourseIdForModule(moduleId);
  if (!courseId || !isAssignedMentor(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only assigned Mentors can add videos.' });
    return;
  }
  const url = sanitizeSafeHttpUrl(String(req.body?.url || ''));
  if (!url || !req.body?.title) {
    res.status(400).json({ error: 'Valid video title and HTTP/HTTPS URL required.' });
    return;
  }
  const id = uid('vid');
  db.prepare(`INSERT INTO videos (id, module_id, title, description, url, duration_min, is_required, version, is_removed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, ?)`).run(
    id, moduleId, String(req.body.title).trim(), String(req.body.description || '').trim(), url, Number(req.body.durationMin || 10), req.body.isRequired === false ? 0 : 1, nowIso()
  );
  res.status(201).json({ id });
});

router.post('/modules/:moduleId/materials', requireAuth, requireRole('COURSE_MENTOR'), (req: AuthRequest, res) => {
  const moduleId = String(req.params.moduleId);
  const courseId = getCourseIdForModule(moduleId);
  if (!courseId || !isAssignedMentor(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only assigned Mentors can add study materials.' });
    return;
  }
  if (!req.body?.title || !req.body?.contentText) {
    res.status(400).json({ error: 'Title and content text are required.' });
    return;
  }
  const id = uid('mat');
  db.prepare(`INSERT INTO study_materials (id, module_id, title, description, content_text, file_url, version, is_removed, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?)`).run(
    id, moduleId, String(req.body.title).trim(), String(req.body.description || '').trim(), String(req.body.contentText).trim(), sanitizeSafeHttpUrl(req.body.fileUrl), nowIso()
  );
  // Also index into course chatbot source content!
  db.prepare(`INSERT INTO chatbot_source_content (id, course_id, source_type, title, content, tags) VALUES (?, ?, 'NOTE', ?, ?, ?)`).run(
    uid('cb'), courseId, String(req.body.title).trim(), String(req.body.contentText).trim(), String(req.body.title).toLowerCase()
  );
  res.status(201).json({ id });
});

const questionSchema = z.object({
  prompt: z.string().min(4),
  options: z.array(z.string().min(1)).min(2).max(6),
  correctOptionIndex: z.number().int().min(0),
  marks: z.number().int().min(1).default(10),
  explanation: z.string().optional(),
});

router.post('/modules/:moduleId/exercises', requireAuth, requireRole('COURSE_MENTOR'), (req: AuthRequest, res) => {
  const moduleId = String(req.params.moduleId);
  const courseId = getCourseIdForModule(moduleId);
  if (!courseId || !isAssignedMentor(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only assigned Mentors can create exercises.' });
    return;
  }
  const parsed = z.object({
    title: z.string().min(3),
    description: z.string().max(2000).optional().default(''),
    deadlineEnabled: z.boolean().default(false),
    deadlineAt: z.string().nullable().optional(),
    questions: z.array(questionSchema).min(1),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid exercise payload.' });
    return;
  }

  const exId = uid('ex');
  const avId = uid('av');
  const totalMarks = parsed.data.questions.reduce((a, q) => a + q.marks, 0);
  const ts = nowIso();

  withTransaction(() => {
    db.prepare(`INSERT INTO exercises (id, module_id, title, description, deadline_enabled, deadline_at, current_version, is_removed, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?)`).run(
      exId, moduleId, parsed.data.title.trim(), parsed.data.description.trim(), parsed.data.deadlineEnabled ? 1 : 0, parsed.data.deadlineEnabled ? parsed.data.deadlineAt ?? null : null, ts
    );
    db.prepare(`INSERT INTO assessment_versions (id, parent_type, parent_id, version_number, total_marks, time_limit_min, created_at) VALUES (?, 'EXERCISE', ?, 1, ?, NULL, ?)`).run(avId, exId, totalMarks, ts);
    parsed.data.questions.forEach((q, i) => {
      db.prepare(`INSERT INTO questions (id, assessment_version_id, prompt, options_json, correct_option_index, marks, explanation, order_index) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
        uid('q'), avId, q.prompt.trim(), JSON.stringify(q.options), Math.min(q.correctOptionIndex, q.options.length - 1), q.marks, q.explanation ?? '', i
      );
    });
  });

  res.status(201).json({ id: exId });
});

router.post('/modules/:moduleId/tests', requireAuth, requireRole('COURSE_MENTOR'), (req: AuthRequest, res) => {
  const moduleId = String(req.params.moduleId);
  const courseId = getCourseIdForModule(moduleId);
  if (!courseId || !isAssignedMentor(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only assigned Mentors can create tests.' });
    return;
  }
  const parsed = z.object({
    title: z.string().min(3),
    description: z.string().max(2000).optional().default(''),
    timeLimitMin: z.number().int().min(1).max(240).default(15),
    isGate: z.boolean().default(false),
    deadlineEnabled: z.boolean().default(false),
    deadlineAt: z.string().nullable().optional(),
    questions: z.array(questionSchema).min(1),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid test payload.' });
    return;
  }

  const tstId = uid('tst');
  const avId = uid('av');
  const totalMarks = parsed.data.questions.reduce((a, q) => a + q.marks, 0);
  const ts = nowIso();

  withTransaction(() => {
    db.prepare(`INSERT INTO tests (id, module_id, title, description, total_marks, time_limit_min, is_gate, deadline_enabled, deadline_at, current_version, is_removed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)`).run(
      tstId, moduleId, parsed.data.title.trim(), parsed.data.description.trim(), totalMarks, parsed.data.timeLimitMin,
      parsed.data.isGate ? 1 : 0, parsed.data.deadlineEnabled ? 1 : 0, parsed.data.deadlineEnabled ? parsed.data.deadlineAt ?? null : null, ts
    );
    db.prepare(`INSERT INTO assessment_versions (id, parent_type, parent_id, version_number, total_marks, time_limit_min, created_at) VALUES (?, 'TEST', ?, 1, ?, ?, ?)`).run(avId, tstId, totalMarks, parsed.data.timeLimitMin, ts);
    parsed.data.questions.forEach((q, i) => {
      db.prepare(`INSERT INTO questions (id, assessment_version_id, prompt, options_json, correct_option_index, marks, explanation, order_index) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
        uid('q'), avId, q.prompt.trim(), JSON.stringify(q.options), Math.min(q.correctOptionIndex, q.options.length - 1), q.marks, q.explanation ?? '', i
      );
    });
    if (parsed.data.isGate) {
      db.prepare(`UPDATE modules SET gate_test_id = ? WHERE id = ?`).run(tstId, moduleId);
    }
  });

  res.status(201).json({ id: tstId });
});

// MENTOR: Independently update deadline of existing exercise/test (logged!)
router.patch('/assessments/:type/:id/deadline', requireAuth, requireRole('COURSE_MENTOR'), (req: AuthRequest, res) => {
  const type = String(req.params.type).toUpperCase();
  const id = String(req.params.id);
  if (type !== 'EXERCISE' && type !== 'TEST') {
    res.status(400).json({ error: 'Invalid assessment type.' });
    return;
  }
  const table = type === 'EXERCISE' ? 'exercises' : 'tests';
  const item = db.prepare(`SELECT a.*, m.course_id FROM ${table} a JOIN modules m ON m.id = a.module_id WHERE a.id = ?`).get(id) as Record<string, unknown> | undefined;
  if (!item) {
    res.status(404).json({ error: 'Assessment not found.' });
    return;
  }
  const courseId = String(item.course_id);
  if (!isAssignedMentor(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only assigned Course Mentors can update assessment deadlines.' });
    return;
  }

  const enabled = Boolean(req.body?.deadlineEnabled);
  const newAt = enabled && req.body?.deadlineAt ? String(req.body.deadlineAt) : null;

  withTransaction(() => {
    db.prepare(`UPDATE ${table} SET deadline_enabled = ?, deadline_at = ? WHERE id = ?`).run(enabled ? 1 : 0, newAt, id);
    db.prepare(`INSERT INTO deadline_change_logs (id, parent_type, parent_id, previous_at, new_at, enabled, mentor_id, changed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
      uid('dcl'), type, id, (item.deadline_at as string | null) ?? null, newAt, enabled ? 1 : 0, req.user!.id, nowIso()
    );
    notifyEnrolledTrainees(
      courseId,
      `Deadline Updated: ${String(item.title)}`,
      enabled && newAt ? `New deadline set to ${new Date(newAt).toLocaleString()}.` : 'Deadline enforcement has been disabled for this assessment.',
      'DEADLINE_UPDATE',
      `/trainee/course/${courseId}`
    );
  });

  res.json({ ok: true, deadlineEnabled: enabled, deadlineAt: newAt });
});

// Simulations & Optional Materials (Creator or Assigned Mentor)
router.post('/:id/simulations', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  const ok = req.user!.role === 'COURSE_CREATOR' ? isAssignedCreator(req.user!.id, courseId) : isAssignedMentor(req.user!.id, courseId);
  if (!ok) {
    res.status(403).json({ error: 'Not assigned to this course.' });
    return;
  }
  const kind = String(req.body?.kind || 'JSON_TEMPLATE');
  if (kind === 'IFRAME') {
    const check = isAllowedSimulationUrl(String(req.body?.iframeUrl || ''));
    if (!check.valid) {
      res.status(400).json({ error: check.reason });
      return;
    }
  }
  const id = uid('sim');
  db.prepare(`INSERT INTO simulations (id, course_id, module_id, title, description, kind, iframe_url, config_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    id, courseId, req.body?.moduleId ?? null, String(req.body?.title || 'Simulation').trim(),
    String(req.body?.description || '').trim(), kind,
    kind === 'IFRAME' ? String(req.body.iframeUrl) : null,
    kind === 'JSON_TEMPLATE' ? JSON.stringify(req.body.config ?? { templateType: 'GEOSTROPHIC_WIND' }) : null,
    nowIso()
  );
  res.status(201).json({ id });
});

router.post('/:id/optional-materials', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  const ok = req.user!.role === 'COURSE_CREATOR' ? isAssignedCreator(req.user!.id, courseId) : isAssignedMentor(req.user!.id, courseId);
  if (!ok) {
    res.status(403).json({ error: 'Not assigned to this course.' });
    return;
  }
  const id = uid('opt');
  db.prepare(`INSERT INTO optional_materials (id, course_id, module_id, title, description, resource_url, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
    id, courseId, req.body?.moduleId ?? null, String(req.body?.title || '').trim(),
    String(req.body?.description || '').trim(), sanitizeSafeHttpUrl(req.body?.resourceUrl),
    String(req.body?.notes || '').trim(), nowIso()
  );
  res.status(201).json({ id });
});

// CONTENT MODIFICATION APPROVAL WORKFLOW (Section 8)
router.post('/proposals', requireAuth, requireRole('COURSE_MENTOR'), (req: AuthRequest, res) => {
  const schema = z.object({
    courseId: z.string().min(1),
    moduleId: z.string().nullable().optional(),
    contentType: z.enum(['MODULE', 'VIDEO', 'STUDY_MATERIAL', 'EXERCISE', 'TEST']),
    contentId: z.string().min(1),
    action: z.enum(['EDIT', 'REPLACE', 'REMOVE']),
    proposed: z.record(z.string(), z.unknown()).default({}),
    reason: z.string().max(1000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid proposal payload.' });
    return;
  }
  if (!isAssignedMentor(req.user!.id, parsed.data.courseId)) {
    res.status(403).json({ error: 'Not assigned as Mentor to this course.' });
    return;
  }
  if (parsed.data.action === 'REMOVE' && (!parsed.data.reason || parsed.data.reason.trim().length < 5)) {
    res.status(400).json({ error: 'Removal proposals must include a mandatory reason.' });
    return;
  }

  const id = uid('prop');
  db.prepare(`
    INSERT INTO content_modification_proposals (id, course_id, module_id, mentor_id, content_type, content_id, action, proposed_json, reason, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)
  `).run(
    id, parsed.data.courseId, parsed.data.moduleId ?? null, req.user!.id,
    parsed.data.contentType, parsed.data.contentId, parsed.data.action,
    JSON.stringify(parsed.data.proposed), parsed.data.reason ?? '', nowIso()
  );

  notifyCourseCreators(
    parsed.data.courseId,
    `Pending Proposal (${parsed.data.action})`,
    `${req.user!.fullName} submitted a ${parsed.data.action} proposal for ${parsed.data.contentType}.`,
    'APPROVAL_PENDING',
    '/creator/approvals'
  );

  res.status(201).json({ id, status: 'PENDING' });
});

router.get('/proposals/list', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const isCreator = req.user!.role === 'COURSE_CREATOR';
  const rows = isCreator
    ? db.prepare(`
        SELECT p.*, c.code AS course_code, c.title AS course_title, u.full_name AS mentor_name
        FROM content_modification_proposals p
        JOIN courses c ON c.id = p.course_id
        JOIN course_creator_assignments cca ON cca.course_id = c.id
        JOIN users u ON u.id = p.mentor_id
        WHERE cca.creator_id = ?
        ORDER BY CASE WHEN p.status = 'PENDING' THEN 0 ELSE 1 END, p.created_at DESC
      `).all(req.user!.id)
    : db.prepare(`
        SELECT p.*, c.code AS course_code, c.title AS course_title, u.full_name AS mentor_name
        FROM content_modification_proposals p
        JOIN courses c ON c.id = p.course_id
        JOIN users u ON u.id = p.mentor_id
        WHERE p.mentor_id = ?
        ORDER BY p.created_at DESC
      `).all(req.user!.id);

  res.json({ proposals: rows });
});

router.post('/proposals/:id/review', requireAuth, requireRole('COURSE_CREATOR'), (req: AuthRequest, res) => {
  const propId = String(req.params.id);
  const prop = db.prepare(`SELECT * FROM content_modification_proposals WHERE id = ?`).get(propId) as Record<string, unknown> | undefined;
  if (!prop) {
    res.status(404).json({ error: 'Proposal not found.' });
    return;
  }
  const courseId = String(prop.course_id);
  if (!isAssignedCreator(req.user!.id, courseId)) {
    res.status(403).json({ error: 'Only the assigned Course Creator can review this proposal.' });
    return;
  }
  if (prop.mentor_id === req.user!.id) {
    res.status(403).json({ error: 'A mentor may never approve their own proposal.' });
    return;
  }
  if (prop.status !== 'PENDING') {
    res.status(400).json({ error: 'Proposal has already been reviewed.' });
    return;
  }

  const decision = String(req.body?.decision || '').toUpperCase();
  const rejectionReason = String(req.body?.rejectionReason || '').trim();
  if (decision !== 'APPROVE' && decision !== 'REJECT') {
    res.status(400).json({ error: 'Decision must be APPROVE or REJECT.' });
    return;
  }
  if (decision === 'REJECT' && rejectionReason.length < 3) {
    res.status(400).json({ error: 'Please include a rejection reason.' });
    return;
  }

  const ts = nowIso();
  const proposed = JSON.parse(String(prop.proposed_json || '{}')) as Record<string, unknown>;

  withTransaction(() => {
    if (decision === 'REJECT') {
      db.prepare(`UPDATE content_modification_proposals SET status = 'REJECTED', reviewed_by_id = ?, rejection_reason = ?, reviewed_at = ? WHERE id = ?`).run(
        req.user!.id, rejectionReason, ts, propId
      );
      createNotification({
        userId: String(prop.mentor_id),
        title: `Proposal Rejected (${String(prop.content_type)})`,
        message: `Reason: ${rejectionReason}`,
        type: 'APPROVAL_REJECTED',
        linkUrl: '/mentor/proposals',
      });
      return;
    }

    // APPLY APPROVED CHANGES + VERSION HISTORY / REMOVED CONTENT HISTORY
    const cType = String(prop.content_type);
    const cId = String(prop.content_id);
    const action = String(prop.action);

    if (action === 'REMOVE') {
      const table = cType === 'VIDEO' ? 'videos' : cType === 'STUDY_MATERIAL' ? 'study_materials' : cType === 'EXERCISE' ? 'exercises' : cType === 'TEST' ? 'tests' : 'modules';
      const old = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(cId) as Record<string, unknown> | undefined;
      if (old) {
        if (table === 'modules') {
          db.prepare(`UPDATE modules SET status = 'REMOVED', updated_at = ? WHERE id = ?`).run(ts, cId);
        } else {
          db.prepare(`UPDATE ${table} SET is_removed = 1 WHERE id = ?`).run(cId);
        }
        db.prepare(`INSERT INTO removed_content (id, course_id, content_type, content_id, title, reason, removed_by_id, removed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
          uid('rem'), courseId, cType, cId, String(old.title || cId), String(prop.reason || 'Approved removal'), req.user!.id, ts
        );
      }
    } else if (cType === 'VIDEO') {
      const old = db.prepare(`SELECT * FROM videos WHERE id = ?`).get(cId) as Record<string, unknown> | undefined;
      if (old) {
        const nextVer = Number(old.version || 1) + 1;
        db.prepare(`INSERT INTO content_history (id, course_id, content_type, content_id, version, snapshot, changed_by_id, changed_at) VALUES (?, ?, 'VIDEO', ?, ?, ?, ?, ?)`).run(
          uid('ch'), courseId, cId, Number(old.version || 1), JSON.stringify(old), req.user!.id, ts
        );
        db.prepare(`UPDATE videos SET title = ?, description = ?, url = ?, version = ? WHERE id = ?`).run(
          String(proposed.title ?? old.title),
          String(proposed.description ?? old.description),
          sanitizeSafeHttpUrl(String(proposed.url ?? old.url)) ?? String(old.url),
          nextVer,
          cId
        );
      }
    } else if (cType === 'STUDY_MATERIAL') {
      const old = db.prepare(`SELECT * FROM study_materials WHERE id = ?`).get(cId) as Record<string, unknown> | undefined;
      if (old) {
        const nextVer = Number(old.version || 1) + 1;
        db.prepare(`INSERT INTO content_history (id, course_id, content_type, content_id, version, snapshot, changed_by_id, changed_at) VALUES (?, ?, 'STUDY_MATERIAL', ?, ?, ?, ?, ?)`).run(
          uid('ch'), courseId, cId, Number(old.version || 1), JSON.stringify(old), req.user!.id, ts
        );
        db.prepare(`UPDATE study_materials SET title = ?, description = ?, content_text = ?, version = ? WHERE id = ?`).run(
          String(proposed.title ?? old.title),
          String(proposed.description ?? old.description),
          String(proposed.contentText ?? old.content_text),
          nextVer,
          cId
        );
      }
    } else if (cType === 'EXERCISE' || cType === 'TEST') {
      const table = cType === 'EXERCISE' ? 'exercises' : 'tests';
      const old = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(cId) as Record<string, unknown> | undefined;
      if (old) {
        const nextVer = Number(old.current_version || 1) + 1;
        db.prepare(`INSERT INTO content_history (id, course_id, content_type, content_id, version, snapshot, changed_by_id, changed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
          uid('ch'), courseId, cType, cId, Number(old.current_version || 1), JSON.stringify(old), req.user!.id, ts
        );
        const newQuestions = Array.isArray(proposed.questions) ? (proposed.questions as Array<{ prompt: string; options: string[]; correctOptionIndex: number; marks?: number; explanation?: string }>) : [];
        const newTimeLimit = cType === 'TEST' ? Number(proposed.timeLimitMin ?? old.time_limit_min ?? 15) : null;
        const newTotalMarks = newQuestions.length > 0
          ? newQuestions.reduce((a, q) => a + Number(q.marks ?? 10), 0)
          : Number(old.total_marks ?? 40);

        const newAvId = uid('av');
        db.prepare(`INSERT INTO assessment_versions (id, parent_type, parent_id, version_number, total_marks, time_limit_min, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
          newAvId, cType, cId, nextVer, newTotalMarks, newTimeLimit, ts
        );

        if (newQuestions.length > 0) {
          newQuestions.forEach((q, i) => {
            db.prepare(`INSERT INTO questions (id, assessment_version_id, prompt, options_json, correct_option_index, marks, explanation, order_index) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
              uid('q'), newAvId, q.prompt, JSON.stringify(q.options), q.correctOptionIndex, Number(q.marks ?? 10), q.explanation ?? '', i
            );
          });
        } else {
          // Carry forward prior questions if only metadata changed
          const prevAv = db.prepare(`SELECT id FROM assessment_versions WHERE parent_type = ? AND parent_id = ? AND version_number = ?`).get(cType, cId, Number(old.current_version || 1)) as { id: string } | undefined;
          if (prevAv) {
            const prevQs = db.prepare(`SELECT * FROM questions WHERE assessment_version_id = ? ORDER BY order_index`).all(prevAv.id) as Array<Record<string, unknown>>;
            prevQs.forEach((pq) => {
              db.prepare(`INSERT INTO questions (id, assessment_version_id, prompt, options_json, correct_option_index, marks, explanation, order_index) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
                uid('q'), newAvId, String(pq.prompt), String(pq.options_json), Number(pq.correct_option_index), Number(pq.marks), String(pq.explanation), Number(pq.order_index)
              );
            });
          }
        }

        if (cType === 'TEST') {
          db.prepare(`UPDATE tests SET title = ?, description = ?, total_marks = ?, time_limit_min = ?, current_version = ? WHERE id = ?`).run(
            String(proposed.title ?? old.title), String(proposed.description ?? old.description), newTotalMarks, newTimeLimit, nextVer, cId
          );
        } else {
          db.prepare(`UPDATE exercises SET title = ?, description = ?, current_version = ? WHERE id = ?`).run(
            String(proposed.title ?? old.title), String(proposed.description ?? old.description), nextVer, cId
          );
        }

        // Assessment version integrity rule: update STARTED (unsubmitted) attempts to new version;
        // NEVER touch SUBMITTED attempts!
        db.prepare(`UPDATE attempts SET assessment_version_id = ? WHERE parent_type = ? AND parent_id = ? AND status = 'STARTED'`).run(newAvId, cType, cId);
      }
    }

    db.prepare(`UPDATE content_modification_proposals SET status = 'APPROVED', reviewed_by_id = ?, reviewed_at = ? WHERE id = ?`).run(
      req.user!.id, ts, propId
    );
    createNotification({
      userId: String(prop.mentor_id),
      title: `Proposal Approved (${String(prop.content_type)})`,
      message: `Your ${String(prop.action)} proposal was approved and published.`,
      type: 'APPROVAL_APPROVED',
      linkUrl: '/mentor/proposals',
    });
  });

  res.json({ ok: true, status: decision === 'APPROVE' ? 'APPROVED' : 'REJECTED' });
});

router.get('/:id/history', requireAuth, requireRole('COURSE_CREATOR', 'COURSE_MENTOR'), (req: AuthRequest, res) => {
  const courseId = String(req.params.id);
  const ok = req.user!.role === 'COURSE_CREATOR' ? isAssignedCreator(req.user!.id, courseId) : isAssignedMentor(req.user!.id, courseId);
  if (!ok) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  const contentHistory = db.prepare(`SELECT ch.*, u.full_name AS changed_by_name FROM content_history ch JOIN users u ON u.id = ch.changed_by_id WHERE ch.course_id = ? ORDER BY ch.changed_at DESC`).all(courseId);
  const removedContent = db.prepare(`SELECT rc.*, u.full_name AS removed_by_name FROM removed_content rc JOIN users u ON u.id = rc.removed_by_id WHERE rc.course_id = ? ORDER BY rc.removed_at DESC`).all(courseId);
  res.json({ contentHistory, removedContent });
});

export default router;
