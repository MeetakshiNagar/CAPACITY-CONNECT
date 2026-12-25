import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Use the single canonical seeded SQLite database so the running server and
// seed script always target the same accounts and course records.
// Neither legacy SQLite file is deleted or overwritten.
const dbPath = path.resolve(process.cwd(), 'data', 'capacity_connect.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function uid(prefix = 'id'): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function withTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('TRAINEE','COURSE_CREATOR','COURSE_MENTOR','OPPORTUNITY_CURATOR','ADMIN')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

    CREATE TABLE IF NOT EXISTS trainee_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      organization TEXT DEFAULT '',
      state TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trainer_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      designation TEXT DEFAULT '',
      department TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING','APPROVED','REJECTED')),
      years_exp INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_trainer_profiles_approval ON trainer_profiles(approval_status);

    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS qualifications (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS trainer_skills (
      trainer_id TEXT NOT NULL REFERENCES trainer_profiles(id) ON DELETE CASCADE,
      skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      PRIMARY KEY (trainer_id, skill_id)
    );

    CREATE TABLE IF NOT EXISTS trainer_qualifications (
      trainer_id TEXT NOT NULL REFERENCES trainer_profiles(id) ON DELETE CASCADE,
      qualification_id TEXT NOT NULL REFERENCES qualifications(id) ON DELETE CASCADE,
      PRIMARY KEY (trainer_id, qualification_id)
    );

    CREATE TABLE IF NOT EXISTS courses (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      objectives TEXT NOT NULL,
      prerequisites TEXT NOT NULL,
      banner_url TEXT,
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PUBLISHED','ARCHIVED')),
      certificate_mode TEXT NOT NULL DEFAULT 'AUTO' CHECK (certificate_mode IN ('AUTO','EXTERNAL_UPLOAD')),
      gate_passing_percent INTEGER NOT NULL DEFAULT 60,
      avg_cohort_band_pp INTEGER NOT NULL DEFAULT 5,
      high_score_top_percent INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_courses_status ON courses(status);

    CREATE TABLE IF NOT EXISTS course_creator_assignments (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_at TEXT NOT NULL,
      UNIQUE (course_id, creator_id)
    );

    CREATE TABLE IF NOT EXISTS course_mentor_assignments (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      mentor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_at TEXT NOT NULL,
      UNIQUE (course_id, mentor_id)
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      trainee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      enrolled_at TEXT NOT NULL,
      UNIQUE (course_id, trainee_id)
    );
    CREATE INDEX IF NOT EXISTS idx_enrollments_trainee ON enrollments(trainee_id);

    CREATE TABLE IF NOT EXISTS modules (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      objectives TEXT NOT NULL,
      order_index INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PUBLISHED','REMOVED')),
      gate_test_id TEXT,
      published_at TEXT,
      created_by_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_modules_course_order ON modules(course_id, order_index);

    CREATE TABLE IF NOT EXISTS videos (
      id TEXT PRIMARY KEY,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      url TEXT NOT NULL,
      duration_min INTEGER NOT NULL DEFAULT 0,
      is_required INTEGER NOT NULL DEFAULT 1,
      version INTEGER NOT NULL DEFAULT 1,
      is_removed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_materials (
      id TEXT PRIMARY KEY,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      content_text TEXT NOT NULL,
      file_url TEXT,
      version INTEGER NOT NULL DEFAULT 1,
      is_removed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exercises (
      id TEXT PRIMARY KEY,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      deadline_enabled INTEGER NOT NULL DEFAULT 0,
      deadline_at TEXT,
      current_version INTEGER NOT NULL DEFAULT 1,
      is_removed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tests (
      id TEXT PRIMARY KEY,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      total_marks INTEGER NOT NULL DEFAULT 100,
      time_limit_min INTEGER NOT NULL DEFAULT 20,
      is_gate INTEGER NOT NULL DEFAULT 0,
      deadline_enabled INTEGER NOT NULL DEFAULT 0,
      deadline_at TEXT,
      current_version INTEGER NOT NULL DEFAULT 1,
      is_removed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assessment_versions (
      id TEXT PRIMARY KEY,
      parent_type TEXT NOT NULL CHECK (parent_type IN ('EXERCISE','TEST')),
      parent_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      total_marks INTEGER NOT NULL,
      time_limit_min INTEGER,
      created_at TEXT NOT NULL,
      UNIQUE (parent_type, parent_id, version_number)
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      assessment_version_id TEXT NOT NULL REFERENCES assessment_versions(id) ON DELETE CASCADE,
      prompt TEXT NOT NULL,
      options_json TEXT NOT NULL,
      correct_option_index INTEGER NOT NULL,
      marks INTEGER NOT NULL DEFAULT 10,
      explanation TEXT NOT NULL DEFAULT '',
      order_index INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_questions_version ON questions(assessment_version_id, order_index);

    CREATE TABLE IF NOT EXISTS attempts (
      id TEXT PRIMARY KEY,
      attempt_token TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course_id TEXT NOT NULL,
      module_id TEXT NOT NULL,
      parent_type TEXT NOT NULL CHECK (parent_type IN ('EXERCISE','TEST')),
      parent_id TEXT NOT NULL,
      assessment_version_id TEXT NOT NULL REFERENCES assessment_versions(id),
      started_at TEXT NOT NULL,
      expires_at TEXT,
      status TEXT NOT NULL DEFAULT 'STARTED' CHECK (status IN ('STARTED','SUBMITTED')),
      UNIQUE (user_id, parent_type, parent_id)
    );

    CREATE TABLE IF NOT EXISTS answers (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES questions(id),
      selected_option_index INTEGER,
      time_spent_sec INTEGER NOT NULL DEFAULT 0,
      is_correct INTEGER NOT NULL DEFAULT 0,
      UNIQUE (attempt_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL UNIQUE REFERENCES attempts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assessment_version_id TEXT NOT NULL,
      score_marks INTEGER NOT NULL,
      total_marks INTEGER NOT NULL,
      score_percent REAL NOT NULL,
      is_late INTEGER NOT NULL DEFAULT 0,
      passed INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deadline_change_logs (
      id TEXT PRIMARY KEY,
      parent_type TEXT NOT NULL,
      parent_id TEXT NOT NULL,
      previous_at TEXT,
      new_at TEXT,
      enabled INTEGER NOT NULL,
      mentor_id TEXT NOT NULL REFERENCES users(id),
      changed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS progress (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course_id TEXT NOT NULL,
      module_id TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
      item_type TEXT NOT NULL CHECK (item_type IN ('VIDEO','EXERCISE','TEST')),
      item_id TEXT NOT NULL,
      completed_at TEXT NOT NULL,
      UNIQUE (user_id, item_type, item_id)
    );
    CREATE INDEX IF NOT EXISTS idx_progress_user_course ON progress(user_id, course_id);

    CREATE TABLE IF NOT EXISTS completion_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      module_id TEXT,
      completed_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_completion_mod ON completion_records(user_id, course_id, COALESCE(module_id, '__COURSE__'));

    CREATE TABLE IF NOT EXISTS simulations (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      module_id TEXT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('IFRAME','JSON_TEMPLATE')),
      iframe_url TEXT,
      config_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS optional_materials (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      module_id TEXT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      resource_url TEXT,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS content_modification_proposals (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      module_id TEXT,
      mentor_id TEXT NOT NULL REFERENCES users(id),
      reviewed_by_id TEXT REFERENCES users(id),
      content_type TEXT NOT NULL,
      content_id TEXT NOT NULL,
      action TEXT NOT NULL CHECK (action IN ('EDIT','REPLACE','REMOVE')),
      proposed_json TEXT NOT NULL,
      reason TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
      rejection_reason TEXT,
      created_at TEXT NOT NULL,
      reviewed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_proposals_course_status ON content_modification_proposals(course_id, status);

    CREATE TABLE IF NOT EXISTS content_history (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      content_type TEXT NOT NULL,
      content_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      snapshot TEXT NOT NULL,
      changed_by_id TEXT NOT NULL,
      changed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS removed_content (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      content_type TEXT NOT NULL,
      content_id TEXT NOT NULL,
      title TEXT NOT NULL,
      reason TEXT NOT NULL,
      removed_by_id TEXT NOT NULL,
      removed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS competency_criteria (
      id TEXT PRIMARY KEY,
      target_role TEXT NOT NULL CHECK (target_role IN ('COURSE_CREATOR','COURSE_MENTOR','BOTH')),
      title TEXT NOT NULL,
      skills_logic TEXT NOT NULL DEFAULT 'AND' CHECK (skills_logic IN ('AND','OR')),
      skills_json TEXT NOT NULL,
      qualifications_logic TEXT NOT NULL DEFAULT 'AND' CHECK (qualifications_logic IN ('AND','OR')),
      qualifications_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recruitment_requirements (
      id TEXT PRIMARY KEY,
      course_id TEXT,
      title TEXT NOT NULL,
      roles_needed TEXT NOT NULL,
      skills_logic TEXT NOT NULL DEFAULT 'AND',
      skills_json TEXT NOT NULL,
      qualifications_logic TEXT NOT NULL DEFAULT 'AND',
      qualifications_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','FILLED','CLOSED')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trainer_libraries (
      id TEXT PRIMARY KEY,
      trainer_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS trainer_library_items (
      id TEXT PRIMARY KEY,
      library_id TEXT NOT NULL REFERENCES trainer_libraries(id) ON DELETE CASCADE,
      section TEXT NOT NULL CHECK (section IN ('PUBLICATIONS','RESEARCH_PAPERS','PROJECTS','PRESENTATIONS','RECORDED_LECTURES','STUDY_MATERIALS','OTHER')),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      resource_url TEXT,
      stored_file TEXT,
      original_name TEXT,
      mime_type TEXT,
      file_size INTEGER,
      uploaded_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_library_items ON trainer_library_items(library_id, section);

    CREATE TABLE IF NOT EXISTS meetings (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      host_id TEXT NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      meeting_type TEXT NOT NULL CHECK (meeting_type IN ('INDIVIDUAL','GROUP','DOUBT_SESSION')),
      scheduled_at TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 60,
      platform TEXT NOT NULL DEFAULT 'Video Meeting',
      status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED','CANCELLED')),
      link_url TEXT,
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_meetings_course_sched ON meetings(course_id, scheduled_at);

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      author_id TEXT NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      visibility TEXT NOT NULL CHECK (visibility IN ('MENTORS_ONLY','EVERYONE')),
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_announcements_course ON announcements(course_id, visibility);

    CREATE TABLE IF NOT EXISTS sla_configurations (
      id TEXT PRIMARY KEY,
      threshold_x INTEGER NOT NULL DEFAULT 1,
      threshold_y INTEGER NOT NULL DEFAULT 3,
      threshold_z INTEGER NOT NULL DEFAULT 6,
      normal_hours INTEGER NOT NULL DEFAULT 120,
      low_hours INTEGER NOT NULL DEFAULT 72,
      medium_hours INTEGER NOT NULL DEFAULT 48,
      high_hours INTEGER NOT NULL DEFAULT 24,
      required_yes_percent INTEGER NOT NULL DEFAULT 60,
      min_response_percent INTEGER NOT NULL DEFAULT 50
    );

    CREATE TABLE IF NOT EXISTS issues (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      content_type TEXT NOT NULL,
      content_id TEXT NOT NULL,
      content_title TEXT NOT NULL,
      category TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','ACTION_TAKEN','WAITING_FOR_RESPONSES','RESOLVED','READDRESSAL_REQUIRED')),
      severity TEXT NOT NULL DEFAULT 'NORMAL' CHECK (severity IN ('NORMAL','LOW','MEDIUM','HIGH')),
      sla_due_at TEXT NOT NULL,
      escalated INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (course_id, content_type, content_id, category)
    );
    CREATE INDEX IF NOT EXISTS idx_issues_status ON issues(status, severity);

    CREATE TABLE IF NOT EXISTS issue_reports (
      id TEXT PRIMARY KEY,
      issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
      reporter_id TEXT NOT NULL REFERENCES users(id),
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (issue_id, reporter_id)
    );

    CREATE TABLE IF NOT EXISTS corrective_actions (
      id TEXT PRIMARY KEY,
      issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
      actor_id TEXT NOT NULL REFERENCES users(id),
      description TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS issue_votes (
      id TEXT PRIMARY KEY,
      issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
      reporter_id TEXT NOT NULL REFERENCES users(id),
      vote_yes INTEGER NOT NULL,
      voted_at TEXT NOT NULL,
      UNIQUE (issue_id, reporter_id)
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('CONTESTS','EXAMINATIONS','SCHOLARSHIPS')),
      organization TEXT NOT NULL,
      deadline_at TEXT,
      link_url TEXT NOT NULL,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_by_id TEXT NOT NULL REFERENCES users(id),
      updated_by_id TEXT REFERENCES users(id),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_opportunities_cat ON opportunities(category, is_archived);

    CREATE TABLE IF NOT EXISTS bookmarks (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, opportunity_id)
    );

    CREATE TABLE IF NOT EXISTS certificates (
      id TEXT PRIMARY KEY,
      certificate_hash TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      mode_issued TEXT NOT NULL CHECK (mode_issued IN ('AUTO','EXTERNAL_UPLOAD')),
      status TEXT NOT NULL DEFAULT 'VALID' CHECK (status IN ('VALID','REVOKED','REISSUED')),
      external_file TEXT,
      external_mime TEXT,
      issued_by_id TEXT,
      issued_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (user_id, course_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL,
      link_url TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);

    CREATE TABLE IF NOT EXISTS chatbot_source_content (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      source_type TEXT NOT NULL CHECK (source_type IN ('MODULE','NOTE','FAQ','GLOSSARY')),
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_chatbot_course ON chatbot_source_content(course_id, source_type);

    CREATE TABLE IF NOT EXISTS platform_settings (
      id TEXT PRIMARY KEY,
      platform_name TEXT NOT NULL DEFAULT 'CAPACITY CONNECT',
      tagline TEXT NOT NULL DEFAULT 'One Nation, One Education',
      allow_public_registration INTEGER NOT NULL DEFAULT 1,
      retention_days_archived INTEGER NOT NULL DEFAULT 365,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS seed_meta (
      key TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  // Ensure default SLA configuration exists
  db.prepare(`
    INSERT OR IGNORE INTO sla_configurations (id, threshold_x, threshold_y, threshold_z, normal_hours, low_hours, medium_hours, high_hours, required_yes_percent, min_response_percent)
    VALUES ('default', 1, 3, 6, 120, 72, 48, 24, 60, 50)
  `).run();

  db.prepare(`
    INSERT OR IGNORE INTO platform_settings (id, platform_name, tagline, allow_public_registration, retention_days_archived, updated_at)
    VALUES ('default', 'CAPACITY CONNECT', 'One Nation, One Education', 1, 365, ?)
  `).run(nowIso());

  // Non-destructive upgrade: allow target_role = 'BOTH' on existing competency_criteria tables
  const compMeta = db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'competency_criteria'`).get() as { sql?: string } | undefined;
  if (compMeta?.sql && !compMeta.sql.includes("'BOTH'")) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      BEGIN;
      CREATE TABLE competency_criteria_new (
        id TEXT PRIMARY KEY,
        target_role TEXT NOT NULL CHECK (target_role IN ('COURSE_CREATOR','COURSE_MENTOR','BOTH')),
        title TEXT NOT NULL,
        skills_logic TEXT NOT NULL DEFAULT 'AND' CHECK (skills_logic IN ('AND','OR')),
        skills_json TEXT NOT NULL,
        qualifications_logic TEXT NOT NULL DEFAULT 'AND' CHECK (qualifications_logic IN ('AND','OR')),
        qualifications_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO competency_criteria_new SELECT id, target_role, title, skills_logic, skills_json, qualifications_logic, qualifications_json, updated_at FROM competency_criteria;
      DROP TABLE competency_criteria;
      ALTER TABLE competency_criteria_new RENAME TO competency_criteria;
      COMMIT;
      PRAGMA foreign_keys = ON;
    `);
  }

  // Non-destructive upgrade: add live class metadata columns to existing meetings table
  const mtgCols = new Set(
    (db.prepare(`PRAGMA table_info(meetings)`).all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!mtgCols.has('duration_minutes')) {
    db.exec(`ALTER TABLE meetings ADD COLUMN duration_minutes INTEGER NOT NULL DEFAULT 60;`);
  }
  if (!mtgCols.has('platform')) {
    db.exec(`ALTER TABLE meetings ADD COLUMN platform TEXT NOT NULL DEFAULT 'Video Meeting';`);
  }
  if (!mtgCols.has('status')) {
    db.exec(`ALTER TABLE meetings ADD COLUMN status TEXT NOT NULL DEFAULT 'SCHEDULED';`);
  }
  if (!mtgCols.has('updated_at')) {
    db.exec(`ALTER TABLE meetings ADD COLUMN updated_at TEXT;`);
  }
}

initSchema();
