// Simple email + password accounts. No external setup needed.
// Passwords are never stored: only a salted scrypt hash. After login the server sets a
// signed, httpOnly session cookie (7 days) that is checked on every request.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';

const COOKIE = 'skillora_session';
const MAX_AGE = 60 * 60 * 24 * 7;

function secret() {
  if (process.env.SESSION_SECRET) return new TextEncoder().encode(process.env.SESSION_SECRET);
  const dir = path.resolve(process.env.DATA_DIR || 'data');
  const f = path.join(dir, '.session-secret');
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'));
  return new TextEncoder().encode(fs.readFileSync(f, 'utf8').trim());
}
const KEY = secret();

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}
export function checkPassword(password, salt, hash) {
  const test = crypto.scryptSync(password, salt, 64);
  const real = Buffer.from(hash, 'hex');
  return real.length === test.length && crypto.timingSafeEqual(real, test);
}

export async function issueSession(res, req, user) {
  const token = await new SignJWT({ email: user.email, name: user.name })
    .setProtectedHeader({ alg: 'HS256' }).setSubject(user.sub).setIssuedAt().setExpirationTime(`${MAX_AGE}s`).sign(KEY);
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${secure ? '; Secure' : ''}`);
}

export function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`);
}

function readCookie(req) {
  const m = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='));
  return m ? decodeURIComponent(m.slice(COOKIE.length + 1)) : null;
}

export async function sessionMiddleware(req, res, next) {
  const token = readCookie(req);
  if (token) {
    try {
      const { payload } = await jwtVerify(token, KEY);
      req.user = { sub: payload.sub, email: payload.email, name: payload.name };
    } catch { clearSession(res); }
  }
  if (!req.user && req.headers['x-guest'] === '1') req.guest = true;
  next();
}

export const requireUser = (req, res, next) => req.user ? next() : res.status(401).json({ error: 'Please sign in.' });
export const requireAny = (req, res, next) => (req.user || req.guest) ? next() : res.status(401).json({ error: 'Sign in or continue as a guest.' });
