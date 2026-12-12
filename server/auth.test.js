// Runs against a temporary loopback API, with uniquely named disposable accounts.
// Invoke with DATABASE_URL, REDIS_URL and AUTH_TEST_BASE_URL; never use real accounts.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const db = require('./db');
const base = process.env.AUTH_TEST_BASE_URL;
const origin = process.env.APP_ORIGIN || 'https://e-grad.site';
const contact = `auth-test-${crypto.randomUUID()}@example.invalid`;
const password = `A-${crypto.randomBytes(20).toString('hex')}`;
const nextPassword = `B-${crypto.randomBytes(20).toString('hex')}`;
let cookie;
let csrf;
let nativeToken;
let userId;
const contacts = [contact];

async function request(path, { method = 'GET', body, headers = {}, session = cookie, native = false } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json', 'X-Egrad-Request': '1',
      ...(native ? { 'X-Egrad-Client': 'native' } : { Origin: origin }),
      ...(!native && session ? { Cookie: session } : {}),
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}), ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { response, status: response.status, data: await response.json() };
}

after(async () => {
  // Only test-created identities are removed, with their own cascading sessions.
  if (base) await db.query('DELETE FROM egrad.users WHERE contact = ANY($1::text[])', [contacts]);
  await db.end();
});

test('secure password authentication lifecycle', { skip: !base }, async t => {
  const city = (await db.query('SELECT name FROM egrad.city ORDER BY id LIMIT 1')).rows[0]?.name;
  assert.ok(city, 'Import at least one city before running auth integration tests');
  const neighborhoodId = (await db.query(`SELECT n.id FROM egrad.neighborhood n JOIN egrad.city c ON c.id = n.city_id
    WHERE c.name = $1 ORDER BY n.id LIMIT 1`, [city])).rows[0]?.id;
  assert.ok(neighborhoodId, 'Import neighborhoods for the first city before running auth integration tests');
  const registration = { contact, password, firstName: 'Тест', lastName: 'Профил', city, neighborhoodId };
  await t.test('rejects anonymous access and forged browser requests', async () => {
    assert.equal((await request('/api/me')).status, 401);
    assert.equal((await request('/api/register', { method: 'POST', body: registration, headers: { Origin: 'https://evil.example' } })).status, 403);
    assert.equal((await request('/api/register', { method: 'POST', body: registration, headers: { 'X-Egrad-Request': '' } })).status, 403);
  });
  await t.test('validates password length including bcrypt UTF-8 byte limit', async () => {
    assert.equal((await request('/api/register', { method: 'POST', body: { ...registration, password: 'short' } })).status, 400);
    assert.equal((await request('/api/register', { method: 'POST', body: { ...registration, password: 'ж'.repeat(37) } })).status, 400);
    assert.equal((await request('/api/register', { method: 'POST', body: { ...registration, city: 'Unknown-test-city' } })).status, 400);
  });
  await t.test('registers atomically with bcrypt and a protected cookie, never a browser bearer token', async () => {
    const result = await request('/api/register', { method: 'POST', body: registration });
    assert.equal(result.status, 201);
    assert.equal(result.data.token, undefined);
    const setCookie = result.response.headers.get('set-cookie');
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /Secure/);
    assert.match(setCookie, /SameSite=Lax/);
    assert.match(setCookie, /__Host-egrad_session=/);
    assert.doesNotMatch(setCookie, /Domain=/i);
    cookie = setCookie.split(';')[0];
    csrf = result.data.csrfToken;
    userId = result.data.user.id;
    assert.equal(result.response.headers.get('cache-control'), 'no-store');
    assert.equal(result.response.headers.get('access-control-allow-origin'), null);
    const row = (await db.query('SELECT password_hash FROM egrad.users WHERE id = $1', [userId])).rows[0];
    assert.match(row.password_hash, /^\$2[aby]\$12\$/);
    assert.ok(await bcrypt.compare(password, row.password_hash));
    const stored = (await db.query('SELECT token, expires_at FROM egrad.sessions WHERE user_id = $1', [userId])).rows[0];
    assert.notEqual(stored.token, cookie.split('=')[1]);
    assert.ok(stored.expires_at > new Date());
  });
  await t.test('restores a session and protects civic writes with CSRF', async () => {
    const me = await request('/api/me');
    assert.equal(me.status, 200);
    assert.equal(me.data.user.id, userId);
    assert.equal(me.data.csrfToken, csrf);
    assert.equal((await request('/api/me/topics', { method: 'PUT', body: { topics: [] }, headers: { 'X-CSRF-Token': '' } })).status, 403);
    assert.equal((await request('/api/me/topics', { method: 'PUT', body: { topics: [] } })).status, 200);
    assert.equal((await request('/api/me/topics', { method: 'PUT', body: { topics: [] }, headers: { 'X-CSRF-Token': 'é'.repeat(64) } })).status, 403);
  });
  await t.test('rejects duplicates, unknown contacts and wrong passwords', async () => {
    assert.equal((await request('/api/register', { method: 'POST', body: registration })).status, 409);
    const wrong = await request('/api/login', { method: 'POST', body: { contact, password: 'wrong-password' } });
    const unknown = await request('/api/login', { method: 'POST', body: { contact: `missing-${contact}`, password } });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.data.error, unknown.data.error);
  });
  await t.test('supports native bearer sessions and queues password change requests for an administrator', async () => {
    const login = await request('/api/login', { method: 'POST', body: { contact, password }, native: true });
    assert.equal(login.status, 200);
    nativeToken = login.data.token;
    assert.match(nativeToken, /^[a-f0-9]{64}$/);
    assert.equal(login.response.headers.get('set-cookie'), null);
    assert.equal((await request('/api/me', { native: true, headers: { Authorization: `Bearer ${nativeToken}` } })).status, 200);
    const requestBody = { kind: 'password', reason: 'Забравих паролата след смяна на телефона', hint: 'около 14 знака' };
    assert.equal((await request('/api/account-requests', { method: 'POST', body: requestBody })).status, 200);
    assert.equal((await request('/api/account-requests', { method: 'POST', body: requestBody })).status, 200);
    const pending = await db.query("SELECT count(*)::int AS n FROM egrad.account_request WHERE user_id = $1 AND kind = 'password' AND status = 'pending'", [userId]);
    assert.equal(pending.rows[0].n, 1, 'one pending request per profile');
    assert.equal((await request('/api/password', { method: 'POST', body: { currentPassword: password, newPassword: nextPassword } })).status, 404);
  });
  await t.test('logs out server-side and expires sessions', async () => {
    assert.equal((await request('/api/logout', { method: 'POST' })).status, 200);
    assert.equal((await request('/api/me')).status, 401);
    const login = await request('/api/login', { method: 'POST', body: { contact, password } });
    assert.equal(login.status, 200);
    cookie = login.response.headers.get('set-cookie').split(';')[0];
    await db.query("UPDATE egrad.sessions SET expires_at = now() - interval '1 minute' WHERE user_id = $1", [userId]);
    assert.equal((await request('/api/me')).status, 401);
  });
  await t.test('does not let registration claim a passwordless legacy profile', async () => {
    const legacy = `legacy-${contact}`;
    contacts.push(legacy);
    await db.query('INSERT INTO egrad.users (contact, first_name, last_name, city) VALUES ($1, $2, $3, $4)', [legacy, 'Legacy', 'Test', city]);
    assert.equal((await request('/api/register', { method: 'POST', body: { ...registration, contact: legacy } })).status, 409);
    assert.equal((await request('/api/login', { method: 'POST', body: { contact: legacy, password } })).status, 401);
    const legacyUser = (await db.query('SELECT id FROM egrad.users WHERE contact = $1', [legacy])).rows[0];
    const raw = crypto.randomBytes(32).toString('hex');
    await db.query('INSERT INTO egrad.sessions (token, user_id) VALUES ($1, $2)', [raw, legacyUser.id]);
    assert.equal((await request('/api/me', { native: true, headers: { Authorization: `Bearer ${raw}` } })).status, 401);
  });
  await t.test('throttles repeated attempts', async () => {
    const target = `throttle-${contact}`;
    let response;
    for (let i = 0; i < 11; i++) response = await request('/api/login', { method: 'POST', body: { contact: target, password } });
    assert.equal(response.status, 429);
    assert.equal(response.response.headers.get('retry-after'), '900');
  });
});
