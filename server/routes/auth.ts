import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db, uid, nowIso, withTransaction } from '../db/database.ts';
import {
  attachOptionalUser,
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signSessionToken,
  type AuthRequest,
} from '../middleware/auth.ts';
import { runSlaEscalationCheck } from '../services/notifications.ts';

const router = Router();

const loginSchema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(1).max(200),
});

const registerSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(180),
  password: z.string().min(8).max(128),
  role: z.enum(['TRAINEE', 'COURSE_CREATOR', 'COURSE_MENTOR', 'OPPORTUNITY_CURATOR']),
  organization: z.string().max(160).optional(),
  state: z.string().max(80).optional(),
  designation: z.string().max(120).optional(),
  department: z.string().max(120).optional(),
});

router.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email address and password.' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const row = db
    .prepare(`SELECT id, email, password_hash, full_name, role, is_active FROM users WHERE LOWER(email) = ?`)
    .get(email) as
    | { id: string; email: string; password_hash: string; full_name: string; role: 'TRAINEE' | 'COURSE_CREATOR' | 'COURSE_MENTOR' | 'OPPORTUNITY_CURATOR' | 'ADMIN'; is_active: number }
    | undefined;

  if (!row || !bcrypt.compareSync(parsed.data.password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (row.is_active !== 1) {
    res.status(403).json({ error: 'This account has been deactivated. Contact the administrator.' });
    return;
  }

  const user = {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
  };
  const token = signSessionToken(user);
  setAuthCookie(req, res, token);

  // Check SLA escalations lazily on sign-in
  try {
    runSlaEscalationCheck();
  } catch {
    // non-fatal
  }

  res.json({ user });
});

router.post('/register', (req, res) => {
  const settings = db.prepare(`SELECT allow_public_registration FROM platform_settings WHERE id = 'default'`).get() as { allow_public_registration: number } | undefined;
  if (settings && settings.allow_public_registration !== 1) {
    res.status(403).json({ error: 'Public registration is currently disabled by administrator.' });
    return;
  }

  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Validation failed.',
      details: parsed.error.flatten().fieldErrors,
    });
  return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const exists = db.prepare(`SELECT 1 FROM users WHERE LOWER(email) = ?`).get(email);
  if (exists) {
    res.status(409).json({ error: 'An account with this email address already exists.' });
    return;
  }

  const userId = uid('usr');
  const ts = nowIso();
  const passwordHash = bcrypt.hashSync(parsed.data.password, 10);

  withTransaction(() => {
    db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, role, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 1, ?, ?)
    `).run(userId, email, passwordHash, parsed.data.fullName.trim(), parsed.data.role, ts, ts);

    if (parsed.data.role === 'TRAINEE') {
      db.prepare(`
        INSERT INTO trainee_profiles (id, user_id, organization, state, bio, created_at)
        VALUES (?, ?, ?, ?, '', ?)
      `).run(uid('tp'), userId, parsed.data.organization ?? '', parsed.data.state ?? '', ts);
    } else if (parsed.data.role === 'COURSE_CREATOR' || parsed.data.role === 'COURSE_MENTOR') {
      db.prepare(`
        INSERT INTO trainer_profiles (id, user_id, designation, department, bio, approval_status, years_exp, created_at)
        VALUES (?, ?, ?, ?, '', 'PENDING', 0, ?)
      `).run(uid('tr'), userId, parsed.data.designation ?? '', parsed.data.department ?? '', ts);
      db.prepare(`INSERT INTO trainer_libraries (id, trainer_id) VALUES (?, ?)`).run(uid('lib'), userId);
    }
  });

  const user = {
    id: userId,
    email,
    fullName: parsed.data.fullName.trim(),
    role: parsed.data.role,
  };
  const token = signSessionToken(user);
  setAuthCookie(req, res, token);

  res.status(201).json({ user });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(req, res);
  res.json({ ok: true });
});

router.get('/me', attachOptionalUser, (req: AuthRequest, res) => {
  if (!req.user) {
    res.json({ user: null });
    return;
  }

  let profile: Record<string, unknown> | null = null;
  if (req.user.role === 'TRAINEE') {
    profile = (db.prepare(`SELECT organization, state, bio FROM trainee_profiles WHERE user_id = ?`).get(req.user.id) as Record<string, unknown>) ?? null;
  } else if (req.user.role === 'COURSE_CREATOR' || req.user.role === 'COURSE_MENTOR') {
    const tr = db.prepare(`SELECT id, designation, department, bio, approval_status, years_exp FROM trainer_profiles WHERE user_id = ?`).get(req.user.id) as Record<string, unknown> | undefined;
    if (tr) {
      const skills = db.prepare(`SELECT s.name FROM skills s JOIN trainer_skills ts ON ts.skill_id = s.id WHERE ts.trainer_id = ?`).all(String(tr.id)) as Array<{ name: string }>;
      const quals = db.prepare(`SELECT q.name FROM qualifications q JOIN trainer_qualifications tq ON tq.qualification_id = q.id WHERE tq.trainer_id = ?`).all(String(tr.id)) as Array<{ name: string }>;
      profile = { ...tr, skills: skills.map((s) => s.name), qualifications: quals.map((q) => q.name) };
    }
  }

  res.json({ user: req.user, profile });
});

// Persistent in-app notifications (shared across all 5 roles)
router.get('/notifications', requireAuth, (req: AuthRequest, res) => {
  const rows = db
    .prepare(`SELECT id, title, message, type, link_url, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`)
    .all(req.user!.id);
  const unreadRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0`)
    .get(req.user!.id) as { cnt: number };
  res.json({ notifications: rows, unreadCount: unreadRow.cnt });
});

router.post('/notifications/:id/read', requireAuth, (req: AuthRequest, res) => {
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`).run(req.params.id, req.user!.id);
  res.json({ ok: true });
});

router.post('/notifications/read-all', requireAuth, (req: AuthRequest, res) => {
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`).run(req.user!.id);
  res.json({ ok: true });
});

export default router;
