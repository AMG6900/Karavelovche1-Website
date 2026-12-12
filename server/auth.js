const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const db = require('./db');
const { redis } = require('./cache');

const ORIGIN = process.env.APP_ORIGIN || 'https://e-grad.site';
const SECURE = new URL(ORIGIN).protocol === 'https:';
const COOKIE = SECURE ? '__Host-egrad_session' : 'egrad_session';
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const COST = 12;
const dummyHash = bcrypt.hash(crypto.randomBytes(32).toString('hex'), COST);
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const safeEqual = (a, b) => typeof a === 'string' && typeof b === 'string' &&
  Buffer.byteLength(a) === Buffer.byteLength(b) && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const toUser = row => ({ id: row.id, contact: row.contact, firstName: row.first_name,
  lastName: row.last_name, city: row.city, neighborhoodId: row.neighborhood_id ?? null });

class AuthError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function normalizeContact(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.includes('@') ? trimmed.toLowerCase() : trimmed.replace(/[\s()-]/g, '');
}

// Вид на контакта: имейл или телефон; null, ако не е валиден.
function contactKind(value) {
  if (value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) return 'email';
  if (/^\+?\d{8,15}$/.test(value)) return 'phone';
  return null;
}

function passwordValid(value) {
  return typeof value === 'string' && [...value].length >= 12 &&
    Buffer.byteLength(value, 'utf8') <= 72 && !value.includes('\0');
}

function nativeRequest(req) {
  return req.headers['x-egrad-client'] === 'native' && !req.headers.origin &&
    !req.headers['sec-fetch-site'];
}

function tokenFrom(req) {
  if (nativeRequest(req)) {
    const header = req.headers.authorization || '';
    return /^Bearer [a-f0-9]{64}$/.test(header) ? header.slice(7) : null;
  }
  const cookies = (req.headers.cookie || '').split(';').map(part => part.trim());
  const tokens = cookies.filter(part => part.startsWith(`${COOKIE}=`));
  if (tokens.length !== 1) return null;
  const token = tokens[0].slice(COOKIE.length + 1);
  return /^[a-f0-9]{64}$/.test(token) ? token : null;
}

// „Запомни ме“: без него cookie е сесионна и изчезва при затваряне на браузъра.
function cookie(res, token, clear = false, remember = true) {
  const maxAge = clear ? '; Max-Age=0' : remember ? `; Max-Age=${SESSION_SECONDS}` : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${clear ? '' : token}; Path=/; HttpOnly; SameSite=Lax${maxAge}${SECURE ? '; Secure' : ''}`);
}

async function session(req) {
  if (req.authSession !== undefined) return req.authSession;
  const token = tokenFrom(req);
  if (!token) return (req.authSession = null);
  const { rows } = await db.query(`SELECT u.*, s.csrf_token FROM egrad.sessions s
    JOIN egrad.users u ON u.id = s.user_id
    WHERE s.token = $1 AND s.expires_at > now() AND u.password_hash IS NOT NULL`, [digest(token)]);
  return (req.authSession = rows[0] || null);
}

async function currentUser(req) {
  const row = await session(req);
  return row ? toUser(row) : null;
}

async function guard(req) {
  const origin = req.headers.origin;
  if (origin && origin !== ORIGIN) throw new AuthError(403, 'Непозволен източник на заявката.');
  if (req.headers['sec-fetch-site'] === 'cross-site') throw new AuthError(403, 'Непозволена заявка.');
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;
  if (req.headers['x-egrad-request'] !== '1') throw new AuthError(403, 'Невалидна защита на заявката.');
  if (!nativeRequest(req) && origin !== ORIGIN) throw new AuthError(403, 'Невалиден източник на заявката.');
  if ((req.headers['content-type'] || '').split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new AuthError(415, 'Очакват се JSON данни.');
  }
  const path = new URL(req.url, ORIGIN).pathname;
  if (!nativeRequest(req) && !['/api/login', '/api/register'].includes(path)) {
    const row = await session(req);
    if (row && !safeEqual(row.csrf_token, req.headers['x-csrf-token'])) {
      throw new AuthError(403, 'Невалидна защита на сесията. Презаредете страницата.');
    }
  }
}

// Atomic Redis windows survive restarts. Contact keys contain hashes, not personal data.
async function throttle(key, limit, seconds = 900) {
  if (!redis?.isReady) throw new AuthError(503, 'Входът временно не е достъпен. Опитайте отново.');
  let count;
  try {
    count = await redis.eval(`local n = redis.call('INCR', KEYS[1]);
      if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end; return n`, {
      keys: [`egrad:auth:${process.env.AUTH_RATE_NAMESPACE || 'v1'}:${key}`], arguments: [String(seconds)],
    });
  } catch { throw new AuthError(503, 'Входът временно не е достъпен. Опитайте отново.'); }
  if (Number(count) > limit) throw new AuthError(429, 'Твърде много опити. Опитайте след 15 минути.');
}

let activeHashes = 0;
async function expensive(fn) {
  if (activeHashes >= 4) throw new AuthError(429, 'Сървърът е зает. Опитайте след малко.');
  activeHashes++;
  try { return await fn(); } finally { activeHashes--; }
}

async function issue(req, res, client, userId, remember = true) {
  const token = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(32).toString('hex');
  await client.query(`INSERT INTO egrad.sessions (token, user_id, csrf_token, expires_at)
    VALUES ($1, $2, $3, now() + interval '7 days')`, [digest(token), userId, csrfToken]);
  if (!nativeRequest(req)) cookie(res, token, false, remember);
  return { csrfToken, ...(nativeRequest(req) ? { token } : {}) };
}

async function handle(req, res, url, send, { readJson, me }) {
  const path = url.pathname;
  if (req.method === 'GET' && path === '/api/me') {
    const row = await session(req);
    if (!row) { cookie(res, '', true); throw new AuthError(401, 'Нямате активна сесия.'); }
    return send(res, 200, { user: toUser(row), csrfToken: row.csrf_token, ...(await me(row.id)) }), true;
  }
  if (req.method === 'POST' && path === '/api/me/contacts') {
    const row = await session(req);
    if (!row) throw new AuthError(401, 'Нямате активна сесия.');
    const body = await readJson(req);
    const contact = normalizeContact(body?.contact);
    const kind = contactKind(contact);
    if (!kind) throw new AuthError(400, 'Невалиден имейл или телефон.');
    await throttle(`contact-add:${row.id}`, 10);
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      // Допуска се само един контакт от всеки вид, а контактът не може да е зает от друг профил.
      const { rowCount } = await client.query(`INSERT INTO egrad.user_contact (value, user_id, kind)
        SELECT $1::text, $2::integer, $3::text
        WHERE NOT EXISTS (SELECT 1 FROM egrad.user_contact WHERE user_id = $2::integer AND kind = $3::text)
        ON CONFLICT (value) DO NOTHING`, [contact, row.id, kind]);
      if (!rowCount) throw new AuthError(409, 'Не може да добавите този контакт. Вече имате такъв вид контакт или той е зает.');
      await client.query('COMMIT');
    } catch (err) { await client.query('ROLLBACK'); throw err; }
    finally { client.release(); }
    return send(res, 200, await me(row.id)), true;
  }
  if (req.method !== 'POST' || !['/api/register', '/api/login', '/api/logout', '/api/account-requests'].includes(path)) return false;
  if (path === '/api/logout') {
    const token = tokenFrom(req);
    if (token) await db.query('DELETE FROM egrad.sessions WHERE token = $1', [digest(token)]);
    cookie(res, '', true);
    return send(res, 200, { ok: true }), true;
  }
  const body = await readJson(req);
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AuthError(400, 'Невалидна заявка.');
  const contact = normalizeContact(body.contact);
  // The trusted Nginx hop overwrites X-Real-IP. Never trust arbitrary forwarded chains.
  const ip = ['127.0.0.1', '::1'].includes(req.socket.remoteAddress) ? req.headers['x-real-ip'] || req.socket.remoteAddress : req.socket.remoteAddress;
  await throttle(`ip:${digest(String(ip))}`, 200);
  // Забравена парола и промяна на имейл се извършват от администратор: тук се записва само заявката.
  if (path === '/api/account-requests') {
    const row = await session(req);
    if (!row) throw new AuthError(401, 'Нямате активна сесия.');
    const kind = body.kind === 'password' || body.kind === 'email' ? body.kind : null;
    if (!kind) throw new AuthError(400, 'Невалидна заявка.');
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (reason.length < 10 || reason.length > 1000) throw new AuthError(400, 'Опишете накратко причината (поне 10 знака).');
    // За паролата се записва само описание на последната парола, никога самата парола.
    const hint = kind === 'password' && typeof body.hint === 'string' ? body.hint.trim().slice(0, 300) || null : null;
    let requestedEmail = null;
    if (kind === 'email') {
      requestedEmail = normalizeContact(body.requestedEmail);
      if (contactKind(requestedEmail) !== 'email') throw new AuthError(400, 'Въведете валиден имейл.');
    }
    await throttle(`account-request:${row.id}`, 5, 24 * 60 * 60);
    await db.query(`INSERT INTO egrad.account_request (user_id, kind, reason, hint, requested_email)
      VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id, kind) WHERE status = 'pending' DO NOTHING`,
    [row.id, kind, reason, hint, requestedEmail]);
    return send(res, 200, { ok: true }), true;
  }
  if (contact.length > 254 || !(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact) || /^\+?\d{8,15}$/.test(contact))) {
    throw new AuthError(400, 'Невалиден имейл или телефон.');
  }
  await throttle(`contact:${digest(contact)}`, 10);
  if (path === '/api/login') {
    if (typeof body.password !== 'string' || Buffer.byteLength(body.password) > 72) throw new AuthError(401, 'Невалиден контакт или парола.');
    const { rows } = await db.query(`SELECT u.* FROM egrad.user_contact c JOIN egrad.users u ON u.id = c.user_id
      WHERE c.value = $1`, [contact]);
    const row = rows[0];
    const valid = await expensive(async () => bcrypt.compare(body.password, row?.password_hash || await dummyHash));
    if (!valid || !row?.password_hash) throw new AuthError(401, 'Невалиден контакт или парола.');
    // Lock the password version so a concurrent password change cannot issue a stale session.
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const locked = await client.query('SELECT id FROM egrad.users WHERE id = $1 AND password_hash = $2 FOR UPDATE', [row.id, row.password_hash]);
      if (!locked.rowCount) throw new AuthError(401, 'Невалиден контакт или парола.');
      const previous = tokenFrom(req);
      if (previous) await client.query('DELETE FROM egrad.sessions WHERE token = $1', [digest(previous)]);
      await client.query('DELETE FROM egrad.sessions WHERE user_id = $1 AND expires_at <= now()', [row.id]);
      const credentials = await issue(req, res, client, row.id, body.remember === true);
      await client.query('COMMIT');
      return send(res, 200, { ...credentials, user: toUser(row), ...(await me(row.id)) }), true;
    } catch (err) { await client.query('ROLLBACK'); res.removeHeader('Set-Cookie'); throw err; }
    finally { client.release(); }
  }
  if (!passwordValid(body.password)) throw new AuthError(400, 'Паролата трябва да е поне 12 знака и най-много 72 UTF-8 байта.');
  const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
  const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';
  const city = typeof body.city === 'string' ? body.city.trim() : '';
  if ([firstName, lastName, city].some(value => value.length < 2 || value.length > 60)) throw new AuthError(400, 'Попълнете валидни имена и град.');
  const known = await db.query('SELECT 1 FROM egrad.city WHERE name = $1', [city]);
  if (!known.rowCount) throw new AuthError(400, 'Изберете град от списъка.');
  // Кварталът трябва да принадлежи на избрания град.
  const neighborhoodId = Number.isInteger(body.neighborhoodId) ? body.neighborhoodId : null;
  if (!neighborhoodId) throw new AuthError(400, 'Изберете квартал.');
  const inCity = await db.query(`SELECT 1 FROM egrad.neighborhood n JOIN egrad.city c ON c.id = n.city_id
    WHERE n.id = $1 AND c.name = $2`, [neighborhoodId, city]);
  if (!inCity.rowCount) throw new AuthError(400, 'Изберете квартал от списъка.');
  const hash = await expensive(() => bcrypt.hash(body.password, COST));
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`INSERT INTO egrad.users (contact, first_name, last_name, city, password_hash, neighborhood_id)
      VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (contact) DO NOTHING RETURNING *`, [contact, firstName, lastName, city, hash, neighborhoodId]);
    if (!rows.length) throw new AuthError(409, 'Не може да се създаде профил с този контакт. Опитайте вход или потърсете съдействие.');
    const row = rows[0];
    const added = await client.query(`INSERT INTO egrad.user_contact (value, user_id, kind) VALUES ($1, $2, $3)
      ON CONFLICT (value) DO NOTHING RETURNING value`, [contact, row.id, contactKind(contact)]);
    if (!added.rowCount) throw new AuthError(409, 'Не може да се създаде профил с този контакт. Опитайте вход или потърсете съдействие.');
    await client.query('INSERT INTO egrad.subscription (user_id, topic_code) SELECT $1, code FROM egrad.topic', [row.id]);
    const credentials = await issue(req, res, client, row.id, body.remember === true);
    await client.query('COMMIT');
    return send(res, 201, { ...credentials, user: toUser(row), ...(await me(row.id)) }), true;
  } catch (err) { await client.query('ROLLBACK'); res.removeHeader('Set-Cookie'); throw err; }
  finally { client.release(); }
}

module.exports = { handle, guard, currentUser, AuthError, passwordValid, contactKind, normalizeContact };
