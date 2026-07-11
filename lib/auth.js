import crypto from 'crypto';
import { cookies } from 'next/headers';
import { getDb } from './db';

const SECRET = process.env.AUTH_SECRET || 'dev-secret-doi-khi-len-production';
const COOKIE_NAME = 'session';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 ngày

function sign(payload) {
  return crypto.createHmac('sha256', SECRET).update(payload).digest('hex');
}

export function createToken(userId) {
  const payload = `${userId}.${Date.now()}`;
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [userId, ts, sig] = parts;
  const payload = `${userId}.${ts}`;
  const expected = sign(payload);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Date.now() - Number(ts) > MAX_AGE * 1000) return null;
  return Number(userId);
}

export function getCurrentUser() {
  const token = cookies().get(COOKIE_NAME)?.value;
  const userId = verifyToken(token);
  if (!userId) return null;
  const db = getDb();
  return (
    db.prepare('SELECT id, email, name, avatar, role FROM users WHERE id = ?').get(userId) || null
  );
}

export function isAdmin(user) {
  return user?.role === 'admin';
}

export function sessionCookie(userId) {
  return {
    name: COOKIE_NAME,
    value: createToken(userId),
    options: {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: MAX_AGE,
    },
  };
}

export { COOKIE_NAME };
