// Shared database catalogs and one upstream live connection per requested city.
const db = require('./db');
const { readTransitCache, writeTransitCache } = require('./cache');
const { text, normalizeRoute, normalizeStop, normalizeDeparture, decodePolyline } = require('./transit-codec');
const { createCatalogStore } = require('./transit-catalog');
const { createFeedManager } = require('./transit-feed');
const { createSofiaFeed } = require('./sofia-cgm');
const sofiaSnapshot = createSofiaFeed();
const UPSTREAM = process.env.TRANSIT_UPSTREAM || 'https://api.livetransport.eu';
const pending = new Map();

async function fetchUpstream(path) {
  const response = await fetch(`${UPSTREAM}${path}`, { signal: AbortSignal.timeout(8000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`upstream ${response.status}`);
  return response.json();
}
async function upstreamJson(path, ttl) {
  const cached = await readTransitCache(path);
  if (cached !== undefined) return cached;
  if (pending.has(path)) return pending.get(path);
  const request = fetchUpstream(path).then(async value => {
    if (value !== null) await writeTransitCache(path, value, ttl);
    return value;
  });
  pending.set(path, request);
  try { return await request; } finally { pending.delete(path); }
}
const catalogs = createCatalogStore(db, fetchUpstream);
const feeds = createFeedManager({ url: process.env.TRANSIT_UPSTREAM_WS || 'wss://api.livetransport.eu',
  routeMap: catalogs.routeMap, applyUpdates: catalogs.applyUpdates });
const network = city => catalogs.load(city);
const refreshCatalog = city => catalogs.refresh(city);

async function cityExists(city) {
  const { rowCount } = await db.query('SELECT 1 FROM egrad.city WHERE id = $1', [city]);
  return rowCount > 0;
}

async function cities() {
  const { rows } = await db.query(`SELECT c.id, c.name, c.lat, c.lng,
      (SELECT COUNT(*) FROM egrad.neighborhood n WHERE n.city_id = c.id)::int AS neighborhoods
    FROM egrad.city c ORDER BY c.name`);
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    center: c.lat == null ? null : [c.lat, c.lng],
    neighborhoods: c.neighborhoods,
  }));
}

async function nearbyStops(city, lat, lng, radiusM = 500) {
  const { rows } = await db.query(
    `SELECT * FROM (
       SELECT id, name, types,
         6371000 * 2 * asin(sqrt(
           power(sin(radians(lat - $2) / 2), 2) +
           cos(radians($2)) * cos(radians(lat)) * power(sin(radians(lng - $3) / 2), 2)
         )) AS distance_m
       FROM egrad.transit_stop
       WHERE city_id = $1 AND lat BETWEEN $2 - 0.01 AND $2 + 0.01 AND lng BETWEEN $3 - 0.01 AND $3 + 0.01
     ) s WHERE distance_m <= $4 ORDER BY distance_m LIMIT 5`,
    [city, lat, lng, radiusM],
  );
  return rows.map((s) => ({ id: s.id, name: s.name, types: s.types, distanceM: Math.round(s.distance_m) }));
}

async function departures(city, stopId, limit) {
  await catalogs.load(city);
  const board = await upstreamJson(`/${city}/virtual-board/${encodeURIComponent(stopId)}?limit=${limit}`, 10_000);
  if (!board) return null;
  if (!Array.isArray(board.departures)) throw new Error('Invalid departure board');
  return board.departures.map(row => normalizeDeparture(row, catalogs.routeMap(city))).filter(Boolean);
}

async function handle(req, res, url, send) {
  if (url.pathname !== '/api/transit' && !url.pathname.startsWith('/api/transit/')) return false;
  if (req.method !== 'GET') return send(res, 405, { error: 'Методът не е позволен.' }), true;
  const parts = url.pathname.split('/').filter(Boolean);
  try {
    if (parts[2] === 'cities' && parts.length === 3) return send(res, 200, { cities: await cities() }), true;
    const city = parts[2];
    if (!city || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(city) || !await cityExists(city)) {
      return send(res, 404, { error: 'Непознат град.' }), true;
    }
    if (parts[3] === 'network' && parts.length === 4) return send(res, 200, await network(city)), true;
    if (parts[3] === 'vehicles' && parts.length === 4) {
      await catalogs.load(city);
      const snapshot = city === 'sofia' ? await sofiaSnapshot(catalogs.routeMap(city)) : feeds.snapshot(city);
      return send(res, 200, snapshot), true;
    }
    if (parts[3] === 'departures' && parts.length === 5) {
      let stopId;
      try { stopId = decodeURIComponent(parts[4]); } catch { return send(res, 400, { error: 'Невалидна спирка.' }), true; }
      if (stopId.length > 256) return send(res, 400, { error: 'Невалидна спирка.' }), true;
      const requested = Number(url.searchParams.get('limit'));
      const limit = Number.isFinite(requested) && requested > 0 ? Math.min(30, Math.floor(requested)) : 12;
      const list = await departures(city, stopId, limit);
      if (!list) return send(res, 404, { error: 'Спирката не е намерена.' }), true;
      return send(res, 200, { stopId, departures: list, fetchedAt: Date.now() }), true;
    }
    return send(res, 404, { error: 'Не е намерено.' }), true;
  } catch (error) {
    console.error('Transit source unavailable:', error.code || error.name);
    return send(res, 502, { error: 'Източникът на транспортни данни временно не отговаря. Опитайте отново.' }), true;
  }
}
module.exports = { handle, decodePolyline, fetchUpstream, normalizeRoute, normalizeStop, text,
  nearbyStops, cityExists, refreshCatalog, network };
