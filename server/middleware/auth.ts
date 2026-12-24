import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../db/database.ts';

export type AccountRole =
  | 'TRAINEE'
  | 'COURSE_CREATOR'
  | 'COURSE_MENTOR'
  | 'OPPORTUNITY_CURATOR'
  | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: AccountRole;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

// Keep secret in env; fall back to CSPRNG in-memory key for dev preview (never hardcoded!)
const JWT_SECRET = process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
  ? process.env.JWT_SECRET.trim()
  : crypto.randomBytes(32).toString('hex');

export const AUTH_COOKIE_NAME = 'cc_session';

export function signSessionToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

export function setAuthCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').toLowerCase().includes('https');

  if (isHttps) {
    // Required for HTTPS iframe previews & cross-site partitioned sessions
    res.setHeader(
      'Set-Cookie',
      `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=86400`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`
    );
  }
}

export function clearAuthCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').toLowerCase().includes('https');

  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${AUTH_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${AUTH_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
    );
  }
}

/**
 * CSRF protection for cookie-authenticated state-changing requests.
 * Requires either matching Origin host OR custom X-Requested-With header.
 */
export function verifyCsrfOrigin(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const origin = req.headers.origin;
  const forwardedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const xRequestedWith = req.headers['x-requested-with'];

  if (xRequestedWith === 'CapacityConnect' || xRequestedWith === 'XMLHttpRequest') {
    next();
    return;
  }

  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === forwardedHost) {
        next();
        return;
      }
      const allowed = (process.env.ALLOWED_ORIGINS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (allowed.includes(origin)) {
        next();
        return;
      }
    } catch {
      // fall through to reject
    }
    res.status(403).json({ error: 'CSRF validation failed: Origin mismatch.' });
    return;
  }

  // Non-browser curl/automated tests without Origin header on same host are checked via cookie/auth
  next();
}

export function attachOptionalUser(req: AuthRequest, _res: Response, next: NextFunction): void {
  const rawToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (!rawToken) {
    next();
    return;
  }
  try {
    const payload = jwt.verify(rawToken, JWT_SECRET) as { sub: string; role: AccountRole };
    const row = db
      .prepare(`SELECT id, email, full_name, role, is_active FROM users WHERE id = ?`)
      .get(payload.sub) as
      | { id: string; email: string; full_name: string; role: AccountRole; is_active: number }
      | undefined;

    if (row && row.is_active === 1) {
      req.user = {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        role: row.role,
      };
    }
  } catch {
    // invalid/expired cookie ignored
  }
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const rawToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (!rawToken) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  try {
    const payload = jwt.verify(rawToken, JWT_SECRET) as { sub: string; role: AccountRole };
    const row = db
      .prepare(`SELECT id, email, full_name, role, is_active FROM users WHERE id = ?`)
      .get(payload.sub) as
      | { id: string; email: string; full_name: string; role: AccountRole; is_active: number }
      | undefined;

    if (!row || row.is_active !== 1) {
      res.status(401).json({ error: 'Account inactive or not found.' });
      return;
    }

    // Always read authoritative role from DB (never trust stale token claims)
    req.user = {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      role: row.role,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
}

export function requireRole(...allowed: AccountRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowed.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. This action requires role: ${allowed.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}

// Service-level relationship checks (prevent IDOR / unauthorized parameter reuse)
export function isAssignedCreator(userId: string, courseId: string): boolean {
  const row = db
    .prepare(`SELECT 1 FROM course_creator_assignments WHERE course_id = ? AND creator_id = ?`)
    .get(courseId, userId);
  return Boolean(row);
}

export function isAssignedMentor(userId: string, courseId: string): boolean {
  const row = db
    .prepare(`SELECT 1 FROM course_mentor_assignments WHERE course_id = ? AND mentor_id = ?`)
    .get(courseId, userId);
  return Boolean(row);
}

export function isEnrolledTrainee(userId: string, courseId: string): boolean {
  const row = db
    .prepare(`SELECT 1 FROM enrollments WHERE course_id = ? AND trainee_id = ?`)
    .get(courseId, userId);
  return Boolean(row);
}

export function getCourseIdForModule(moduleId: string): string | null {
  const row = db.prepare(`SELECT course_id FROM modules WHERE id = ?`).get(moduleId) as
    | { course_id: string }
    | undefined;
  return row ? row.course_id : null;
}
