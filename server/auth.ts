import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';

const SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
  ? process.env.SESSION_SECRET.trim()
  : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const revokedTokens = new Set<string>();

export interface TokenPayload {
  user_id: number;
  role: 'FSSMStudent' | 'FSSMLecturer' | 'Admin';
  email: string;
  jti: string;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  authUser?: {
    user_id: number;
    full_name: string;
    email: string;
    role: 'FSSMStudent' | 'FSSMLecturer' | 'Admin';
    matric_no: string | null;
    staff_id: string | null;
    department: string | null;
    created_at: string;
  };
  authToken?: string;
}

export function issueToken(user: { user_id: number; role: 'FSSMStudent' | 'FSSMLecturer' | 'Admin'; email: string }): string {
  const payload: TokenPayload = {
    user_id: user.user_id,
    role: user.role,
    email: user.email,
    jti: crypto.randomUUID(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, signature] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(signature);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload || typeof payload.user_id !== 'number' || Date.now() > payload.exp) {
      return null;
    }
    if (revokedTokens.has(payload.jti)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function revokeToken(token: string): void {
  const payload = verifyToken(token);
  if (payload?.jti) {
    revokedTokens.add(payload.jti);
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

export function authenticateOptional(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }
  const payload = verifyToken(token);
  if (!payload) {
    next();
    return;
  }
  const user = db
    .prepare('SELECT user_id, full_name, email, role, matric_no, staff_id, department, created_at FROM users WHERE user_id = ?')
    .get(payload.user_id) as AuthenticatedRequest['authUser'] | undefined;
  if (user) {
    req.authUser = user;
    req.authToken = token;
  }
  next();
}

export function requireRole(...allowedRoles: Array<'FSSMStudent' | 'FSSMLecturer' | 'Admin'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const payload = verifyToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    const user = db
      .prepare('SELECT user_id, full_name, email, role, matric_no, staff_id, department, created_at FROM users WHERE user_id = ?')
      .get(payload.user_id) as AuthenticatedRequest['authUser'] | undefined;
    if (!user) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
      res.status(403).json({ error: `Access denied. Required role: ${allowedRoles.join(' or ')}.` });
      return;
    }
    req.authUser = user;
    req.authToken = token;
    next();
  };
}
