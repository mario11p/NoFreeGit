import {createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';

const scrypt = promisify(scryptCallback);
const SESSION_COOKIE = 'tristor_admin';
const SESSION_DAYS = 7;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;

export const AUTH_TABLES = [
  `CREATE TABLE IF NOT EXISTS admin_users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Admin account number.',
    email VARCHAR(120) NOT NULL COMMENT 'Login email chosen by the owner.',
    password_hash VARCHAR(255) NOT NULL COMMENT 'scrypt hash. The plain password is never stored.',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When the account was created.',
    PRIMARY KEY (id),
    UNIQUE KEY uq_admin_users_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    COMMENT='Site owner login. There is no default account or default password.'`,
  `CREATE TABLE IF NOT EXISTS admin_sessions (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Session number.',
    user_id INT UNSIGNED NOT NULL COMMENT 'admin_users.id for this session.',
    token_hash CHAR(64) NOT NULL COMMENT 'SHA-256 of the session cookie.',
    csrf_token CHAR(64) NOT NULL COMMENT 'Token the admin pages must send back on writes.',
    expires_at DATETIME NOT NULL COMMENT 'Session expiry.',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When the owner signed in.',
    PRIMARY KEY (id),
    UNIQUE KEY uq_admin_sessions_token (token_hash),
    KEY idx_admin_sessions_user (user_id),
    KEY idx_admin_sessions_expires (expires_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    COMMENT='Signed-in admin sessions.'`,
];

const loginFailures = new Map();

export async function ensureAuthTables(pool) {
  for (const sql of AUTH_TABLES) {
    await pool.query(sql);
  }
}

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64);
  return `scrypt$16384$8$1$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const derived = await scrypt(password, parts[4], 64);
  const expected = Buffer.from(parts[5], 'hex');
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(expected, derived);
}

export function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    if (key === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return '';
}

function cookieSecure(req) {
  if (process.env.COOKIE_SECURE === 'false') return false;
  if (process.env.COOKIE_SECURE === 'true') return true;
  const forwarded = String(req.get('x-forwarded-proto') || '').split(',')[0].trim();
  return Boolean(req.secure || forwarded === 'https');
}

export function setSessionCookie(req, res, token) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
  ];
  if (cookieSecure(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req, res) {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (cookieSecure(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function loginLocked(ip) {
  const now = Date.now();
  const recent = (loginFailures.get(ip) || []).filter((time) => now - time < LOGIN_WINDOW_MS);
  loginFailures.set(ip, recent);
  return recent.length >= LOGIN_MAX_FAILURES;
}

export function recordLoginFailure(ip) {
  const recent = loginFailures.get(ip) || [];
  recent.push(Date.now());
  loginFailures.set(ip, recent);
}

export function clearLoginFailures(ip) {
  loginFailures.delete(ip);
}

export async function createSession(pool, userId) {
  const token = randomBytes(32).toString('hex');
  const csrf = randomBytes(32).toString('hex');
  await pool.execute(
    `INSERT INTO admin_sessions (user_id, token_hash, csrf_token, expires_at)
     VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))`,
    [userId, hashToken(token), csrf, SESSION_DAYS],
  );
  return {token, csrf};
}

export async function loadSession(pool, req) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  const [rows] = await pool.execute(
    `SELECT s.id, s.user_id, s.csrf_token, u.email
     FROM admin_sessions s
     JOIN admin_users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > NOW()
     LIMIT 1`,
    [hashToken(token)],
  );
  return rows[0] || null;
}

export async function destroySession(pool, req) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return;
  await pool.execute('DELETE FROM admin_sessions WHERE token_hash = ?', [hashToken(token)]);
}

export function requireCsrf(session, req) {
  const sent = String(req.get('x-csrf-token') || '');
  if (!session || !sent || sent.length !== session.csrf_token.length) return false;
  return timingSafeEqual(Buffer.from(sent), Buffer.from(session.csrf_token));
}

export function setupTokenMatches(supplied) {
  const expected = process.env.ADMIN_SETUP_TOKEN || '';
  if (!expected || typeof supplied !== 'string') return false;
  const left = Buffer.from(supplied);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function adminCount(pool) {
  const [rows] = await pool.query('SELECT COUNT(*) AS total FROM admin_users');
  return Number(rows[0].total);
}
