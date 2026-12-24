import { db, uid, nowIso } from '../db/database.ts';
import { classifyIssueSeverity, getSlaHoursForSeverity } from './domainLogic.ts';

export function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type: string;
  linkUrl?: string;
}): void {
  db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, type, link_url, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?)
  `).run(
    uid('ntf'),
    params.userId,
    params.title,
    params.message,
    params.type,
    params.linkUrl ?? null,
    nowIso()
  );
}

export function notifyAdmins(title: string, message: string, type: string, linkUrl?: string): void {
  const admins = db.prepare(`SELECT id FROM users WHERE role = 'ADMIN' AND is_active = 1`).all() as Array<{ id: string }>;
  for (const a of admins) {
    createNotification({ userId: a.id, title, message, type, linkUrl });
  }
}

export function notifyCourseCreators(courseId: string, title: string, message: string, type: string, linkUrl?: string): void {
  const rows = db
    .prepare(`SELECT creator_id FROM course_creator_assignments WHERE course_id = ?`)
    .all(courseId) as Array<{ creator_id: string }>;
  for (const r of rows) {
    createNotification({ userId: r.creator_id, title, message, type, linkUrl });
  }
}

export function notifyCourseMentors(courseId: string, title: string, message: string, type: string, linkUrl?: string): void {
  const rows = db
    .prepare(`SELECT mentor_id FROM course_mentor_assignments WHERE course_id = ?`)
    .all(courseId) as Array<{ mentor_id: string }>;
  for (const r of rows) {
    createNotification({ userId: r.mentor_id, title, message, type, linkUrl });
  }
}

export function notifyEnrolledTrainees(courseId: string, title: string, message: string, type: string, linkUrl?: string): void {
  const rows = db
    .prepare(`SELECT trainee_id FROM enrollments WHERE course_id = ?`)
    .all(courseId) as Array<{ trainee_id: string }>;
  for (const r of rows) {
    createNotification({ userId: r.trainee_id, title, message, type, linkUrl });
  }
}

export function getSlaConfig() {
  return db
    .prepare(`SELECT * FROM sla_configurations WHERE id = 'default'`)
    .get() as {
    id: string;
    threshold_x: number;
    threshold_y: number;
    threshold_z: number;
    normal_hours: number;
    low_hours: number;
    medium_hours: number;
    high_hours: number;
    required_yes_percent: number;
    min_response_percent: number;
  };
}

/**
 * Checks open/unresolved issues for overdue SLAs and notifies Admin once per escalation.
 */
export function runSlaEscalationCheck(): number {
  const now = new Date();
  const overdueIssues = db
    .prepare(
      `SELECT i.id, i.content_title, i.category, i.severity, i.sla_due_at, c.title AS course_title
       FROM issues i
       JOIN courses c ON c.id = i.course_id
       WHERE i.status != 'RESOLVED' AND i.escalated = 0`
    )
    .all() as Array<{
    id: string;
    content_title: string;
    category: string;
    severity: string;
    sla_due_at: string;
    course_title: string;
  }>;

  let escalatedCount = 0;
  for (const issue of overdueIssues) {
    if (new Date(issue.sla_due_at).getTime() < now.getTime()) {
      db.prepare(`UPDATE issues SET escalated = 1, updated_at = ? WHERE id = ?`).run(nowIso(), issue.id);
      notifyAdmins(
        `SLA Overdue: ${issue.content_title}`,
        `Issue (${issue.category}, severity ${issue.severity}) in "${issue.course_title}" exceeded its SLA deadline.`,
        'SLA_ESCALATION',
        '/admin/issues'
      );
      escalatedCount++;
    }
  }
  return escalatedCount;
}

export function recalculateIssueSeverityAndSla(issueId: string): void {
  const cfg = getSlaConfig();
  const issue = db.prepare(`SELECT created_at, severity FROM issues WHERE id = ?`).get(issueId) as {
    created_at: string;
    severity: string;
  } | undefined;
  if (!issue) return;

  const countRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM issue_reports WHERE issue_id = ?`)
    .get(issueId) as { cnt: number };
  const newSeverity = classifyIssueSeverity(
    countRow.cnt,
    cfg.threshold_x,
    cfg.threshold_y,
    cfg.threshold_z
  );
  const hours = getSlaHoursForSeverity(newSeverity, cfg);
  const dueAt = new Date(new Date(issue.created_at).getTime() + hours * 3600 * 1000).toISOString();

  db.prepare(`UPDATE issues SET severity = ?, sla_due_at = ?, updated_at = ? WHERE id = ?`).run(
    newSeverity,
    dueAt,
    nowIso(),
    issueId
  );
}
