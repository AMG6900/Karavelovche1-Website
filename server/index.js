const http = require('node:http');
const db = require('./db');
const transit = require('./transit');
const civic = require('./civic');
const auth = require('./auth');
const { cacheHealthy } = require('./cache');
const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST || '127.0.0.1';

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0;
    req.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > 10_000) {
        reject(new auth.AuthError(413, 'Заявката е твърде голяма.'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try { resolve(bytes ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); }
      catch { reject(new auth.AuthError(400, 'Невалидна JSON заявка.')); }
    });
    req.on('error', reject);
  });
}

function send(res, status, payload) {
  if (status === 429) res.setHeader('Retry-After', '900');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    await auth.guard(req);
    if (req.method === 'OPTIONS') return send(res, 204, {});
    if (req.method === 'GET' && url.pathname === '/api/health') {
      const [postgres, redis] = await Promise.all([
        db.query('SELECT 1 FROM egrad.users LIMIT 1').then(() => true, () => false), cacheHealthy(),
      ]);
      return send(res, postgres && redis ? 200 : 503, { ok: postgres && redis, postgres, redis });
    }
    if (await auth.handle(req, res, url, send, { readJson, me: civic.me })) return;
    if (await civic.handle(req, res, url, send, { currentUser: auth.currentUser, readJson })) return;
    if (await transit.handle(req, res, url, send)) return;
    return send(res, 404, { error: 'Не е намерено.' });
  } catch (err) {
    if (res.writableEnded || res.destroyed) return;
    if (err instanceof auth.AuthError) return send(res, err.status, { error: err.message });
    console.error('API request failed', err.code || err.name || 'Error');
    return send(res, 500, { error: 'Вътрешна грешка.' });
  }
});
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.listen(PORT, HOST, () => console.log('е-Град API:', HOST, server.address().port));
