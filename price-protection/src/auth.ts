import { createHmac, timingSafeEqual } from 'node:crypto';
import type { CookieOptions, NextFunction, Request, Response } from 'express';
import { pool } from './db.js';
import { writeLog } from './log.js';
import { verifyPassword } from './password.js';

const cookieName = 'nodhem_admin';
const sessionHours = 8;
const maxFailures = 5;
const lockMinutes = 15;
const maxPasswordLength = 256;

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/',
};

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error('SESSION_SECRET is missing or too short');
  return value;
}

function sign(value: string) {
  return createHmac('sha256', secret()).update(value).digest('base64url');
}

function createSession() {
  const expires = String(Date.now() + sessionHours * 60 * 60 * 1000);
  return `${expires}.${sign(expires)}`;
}

function readCookie(req: Request) {
  const prefix = `${cookieName}=`;
  return req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}

function hasValidSession(req: Request) {
  const [expires, signature] = readCookie(req)?.split('.') ?? [];
  if (!expires || !signature) return false;

  const expected = Buffer.from(sign(expires));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected) && Number(expires) > Date.now();
}

function hashIp(req: Request) {
  return createHmac('sha256', secret()).update(req.ip ?? 'unknown').digest('hex');
}

async function recentFailures(ipHash: string) {
  const { rows } = await pool.query<{ failures: number }>(
    `select count(*)::int as failures
     from login_attempts
     where ip_hash = $1
       and not succeeded
       and created_at > now() - make_interval(mins => $2)
       and created_at > coalesce(
         (select max(created_at) from login_attempts where ip_hash = $1 and succeeded),
         '-infinity'
       )`,
    [ipHash, lockMinutes],
  );
  return rows[0].failures;
}

export async function login(req: Request, res: Response) {
  const { password } = (req.body ?? {}) as { password?: unknown };
  if (typeof password !== 'string' || password.length === 0 || password.length > maxPasswordLength) {
    res.status(400).json({ error: 'invalid_request' });
    return;
  }

  const storedHash = process.env.ADMIN_PASSWORD_HASH;
  if (!storedHash) throw new Error('ADMIN_PASSWORD_HASH is missing');

  const ipHash = hashIp(req);
  await pool.query(`delete from login_attempts where created_at < now() - interval '1 day'`);

  const failures = await recentFailures(ipHash);
  if (failures >= maxFailures) {
    res.status(429).json({ error: 'locked', minutes: lockMinutes });
    return;
  }

  const correct = await verifyPassword(password, storedHash);
  await pool.query('insert into login_attempts (ip_hash, succeeded) values ($1, $2)', [ipHash, correct]);

  if (!correct) {
    const attemptsLeft = maxFailures - failures - 1;
    if (attemptsLeft === 0) {
      await writeLog('login_locked', `Inloggningen spärrades i ${lockMinutes} minuter efter ${maxFailures} felaktiga försök.`);
    }
    res.status(401).json({ error: 'wrong_password', attemptsLeft });
    return;
  }

  res.cookie(cookieName, createSession(), { ...cookieOptions, maxAge: sessionHours * 60 * 60 * 1000 });
  await writeLog('login', 'Administratören loggade in.');
  res.json({ authenticated: true });
}

export async function logout(req: Request, res: Response) {
  if (hasValidSession(req)) await writeLog('logout', 'Administratören loggade ut.');
  res.clearCookie(cookieName, cookieOptions);
  res.json({ authenticated: false });
}

export function session(req: Request, res: Response) {
  res.set('Cache-Control', 'no-store');
  res.json({ authenticated: hasValidSession(req) });
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  res.set('Cache-Control', 'no-store');
  if (!hasValidSession(req)) {
    res.status(401).json({ error: 'login_required' });
    return;
  }
  next();
}
