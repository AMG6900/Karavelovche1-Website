// API на „е-Град“: регистрация, сесия и излизане. Данните се пазят в SQLite (node:sqlite, вградено в Node 22.5+).
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const transit = require('./transit');

const PORT = Number(process.env.PORT || 3001);
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'egrad.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contact TEXT NOT NULL UNIQUE,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    city TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?\d{8,15}$/;

function normalizeContact(value) {
  const trimmed = String(value || '').trim();
  if (trimmed.includes('@')) return trimmed.toLowerCase();
  return trimmed.replace(/[\s()-]/g, '');
}

function validate(body) {
  const contact = normalizeContact(body.contact);
  const firstName = String(body.firstName || '').trim();
  const lastName = String(body.lastName || '').trim();
  const city = String(body.city || '').trim();
  if (!EMAIL_RE.test(contact) && !PHONE_RE.test(contact)) return { error: 'Невалиден имейл или телефон.' };
  if (firstName.length < 2 || firstName.length > 60) return { error: 'Собственото име е невалидно.' };
  if (lastName.length < 2 || lastName.length > 60) return { error: 'Фамилията е невалидна.' };
  if (city.length < 2 || city.length > 60) return { error: 'Изберете град.' };
  return { value: { contact, firstName, lastName, city } };
}

const toUser = (row) => ({
  id: row.id,
  contact: row.contact,
  firstName: row.first_name,
  lastName: row.last_name,
  city: row.city,
});

function bearer(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

function userByToken(token) {
  if (!token) return null;
  const row = db
    .prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?')
    .get(token);
  return row ? toUser(row) : null;
}

// Регистрацията създава потребител или обновява данните на съществуващ с същия контакт.
function register(input) {
  db.prepare(
    `INSERT INTO users (contact, first_name, last_name, city) VALUES (?, ?, ?, ?)
     ON CONFLICT(contact) DO UPDATE SET
       first_name = excluded.first_name,
       last_name = excluded.last_name,
       city = excluded.city,
       updated_at = datetime('now')`,
  ).run(input.contact, input.firstName, input.lastName, input.city);

  const row = db.prepare('SELECT * FROM users WHERE contact = ?').get(input.contact);
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, row.id);
  return { token, user: toUser(row) };
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 10_000) {
        reject(new Error('invalid json'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error('invalid json'));
      }
    });
    req.on('error', reject);
  });
}

function send(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  const url = new URL(req.url, `http://localhost:${PORT}`);

  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      return send(res, 200, { ok: true });
    }

    if (req.method === 'POST' && url.pathname === '/api/register') {
      const checked = validate(await readJson(req));
      if (checked.error) return send(res, 400, { error: checked.error });
      return send(res, 200, register(checked.value));
    }

    if (req.method === 'GET' && url.pathname === '/api/me') {
      const user = userByToken(bearer(req));
      if (!user) return send(res, 401, { error: 'Нямате активна сесия.' });
      return send(res, 200, { user });
    }

    if (req.method === 'POST' && url.pathname === '/api/logout') {
      const token = bearer(req);
      if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      return send(res, 200, { ok: true });
    }

    if (await transit.handle(req, res, url, send)) return;

    return send(res, 404, { error: 'Не е намерено.' });
  } catch (err) {
    if (err.message === 'invalid json') return send(res, 400, { error: 'Невалидна заявка.' });
    console.error(err);
    return send(res, 500, { error: 'Вътрешна грешка.' });
  }
});

server.listen(PORT, () => {
  console.log(`е-Град API: http://localhost:${PORT}  (база: ${DB_PATH})`);
});
