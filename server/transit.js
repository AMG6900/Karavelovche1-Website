// Градски транспорт в реално време. Данните идват от публичния API на livetransport.eu
// (статичен каталог, табла на спирките и WebSocket с позиции на превозните средства).
// Сървърът ги кешира и ги предава на приложението, за да не натоварва източника.
const zlib = require('node:zlib');

const UPSTREAM = process.env.TRANSIT_UPSTREAM || 'https://api.livetransport.eu';
const UPSTREAM_WS = process.env.TRANSIT_UPSTREAM_WS || 'wss://api.livetransport.eu';
const UPSTREAM_TIMEOUT_MS = 8000;
const STATIC_TTL_MS = 10 * 60 * 1000; // каталогът се променя рядко
const BOARD_TTL_MS = 10 * 1000; // таблата са "почти реално време"
const FEED_IDLE_MS = 3 * 60 * 1000; // WebSocket се затваря, ако никой не пита известно време

// Градовете от регистрацията и съответните идентификатори в livetransport.eu.
const CITIES = [
  { id: 'sofia', name: 'София' },
  { id: 'plovdiv', name: 'Пловдив' },
  { id: 'varna', name: 'Варна' },
  { id: 'burgas', name: 'Бургас' },
  { id: 'stara-zagora', name: 'Стара Загора' },
  { id: 'pleven', name: 'Плевен' },
  { id: 'sliven', name: 'Сливен' },
  { id: 'dobrich', name: 'Добрич' },
  { id: 'blagoevgrad', name: 'Благоевград' },
  { id: 'haskovo', name: 'Хасково' },
  { id: 'yambol', name: 'Ямбол' },
  { id: 'asenovgrad', name: 'Асеновград' },
  { id: 'kazanlak', name: 'Казанлък' },
  { id: 'samokov', name: 'Самоков' },
];
const CITY_IDS = new Set(CITIES.map((c) => c.id));

const GTFS_TYPES = { 0: 'tram', 1: 'metro', 2: 'train', 3: 'bus', 4: 'ferry', 6: 'aerial', 7: 'funicular', 11: 'trolley' };
const TYPE_LABEL = {
  bus: 'Автобус',
  tram: 'Трамвай',
  trolley: 'Тролейбус',
  metro: 'Метро',
  train: 'Влак',
  ferry: 'Ферибот',
  aerial: 'Въжена линия',
  funicular: 'Фуникльор',
  night: 'Нощен',
};
const OCCUPANCY_LABEL = ['Празно', 'Места', 'Малко места', 'Прави пътници', 'Препълнено', 'Пълно', 'Не приема', '', 'Не може да се качи'];

// Кеш за HTTP заявки към източника.
const cache = new Map();

async function upstreamJson(path, ttl) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttl) return hit.value;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const response = await fetch(`${UPSTREAM}${path}`, { signal: controller.signal });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`upstream ${response.status}`);
    const value = await response.json();
    cache.set(path, { at: Date.now(), value });
    return value;
  } finally {
    clearTimeout(timer);
  }
}

// Имената в източника са обекти { bg, en } или низове.
const text = (v) => (v == null ? '' : typeof v === 'string' ? v : (v.bg ?? v.en ?? ''));
// Някои полета са опаковани като { value, Count }.
const unwrap = (v) => (v && typeof v === 'object' && 'value' in v ? v.value : v);

function typeOf(gtfs) {
  return GTFS_TYPES[gtfs] ?? 'bus';
}

// Линия: [id, city, agency, type, color, name, longName].
function normalizeRoute(route) {
  if (!route) return null;
  const type = typeOf(route[3]);
  const name = text(route[5]);
  // Нощните линии са автобуси с черен цвят или префикс N.
  const night = type === 'bus' && (route[4] === '#000000' || /^N\d/i.test(name));
  return {
    id: route[0],
    name,
    longName: text(route[6]),
    agency: route[2],
    type: night ? 'night' : type,
    color: route[4] || '#6c757d',
  };
}

function normalizeStop(stop) {
  const [lat, lng] = unwrap(stop[5]) ?? [0, 0];
  return {
    id: stop[0],
    name: text(stop[3]),
    code: stop[4] ?? null,
    lat,
    lng,
    types: (unwrap(stop[2]) ?? []).map(typeOf),
    routeIds: unwrap(stop[7]) ?? [],
  };
}

// Центровете на градовете идват от източника (регионите), за да се показват правилно на картата.
async function citiesWithCenter() {
  let regions = [];
  try {
    regions = (await upstreamJson('/regions', STATIC_TTL_MS)) ?? [];
  } catch {
    // Без център – клиентът ще използва спирките.
  }
  const centers = new Map();
  for (const region of regions) {
    for (const city of region.cities ?? []) centers.set(city.id, city.location);
  }
  return CITIES.map((c) => ({ ...c, center: centers.get(c.id) ?? null }));
}

// ----- Статичен каталог (линии и спирки) -----

async function network(city) {
  const data = await upstreamJson(`/${city}/data`, STATIC_TTL_MS);
  if (!data) return null;

  const routes = (data.routes ?? []).map(normalizeRoute).filter(Boolean);
  const stops = (data.stops ?? []).map(normalizeStop);
  const typesPresent = [...new Set(routes.map((r) => r.type))];
  return { city, routes, stops, types: typesPresent };
}

// ----- Табло на спирка (реално време) -----

function normalizeDeparture(d) {
  const trip = d[0];
  const time = d[1];
  const status = time[2];
  const cancelled = status === 3;
  const scheduled = time[0];
  const delay = time[1];
  const route = normalizeRoute(trip[2]);
  return {
    tripId: trip[0],
    line: route?.name ?? '',
    type: route?.type ?? 'bus',
    color: route?.color ?? '#6c757d',
    destination: text(trip[3]),
    scheduled,
    delayMs: delay,
    actual: scheduled + delay,
    onTrip: status === 1,
    cancelled,
    vehicle: cancelled ? null : (d[2] ?? null),
    occupancy: cancelled ? null : (OCCUPANCY_LABEL[d[3]] ?? null),
  };
}

async function departures(city, stopId, limit = 12) {
  const board = await upstreamJson(`/${city}/virtual-board/${encodeURIComponent(stopId)}?limit=${limit}`, BOARD_TTL_MS);
  if (!board) return null;
  return (board.departures ?? []).map(normalizeDeparture);
}

// ----- Позиции на превозните средства (WebSocket) -----

// Декодиране на полилиния (Google encoded polyline, точност 5), както в клиента на livetransport.
function decodePolyline(encoded, precision = 5) {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const factor = 10 ** -precision;
  const coordinates = [];
  while (index < encoded.length) {
    for (const axis of ['lat', 'lng']) {
      let shift = 0;
      let result = 0;
      let b;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 'lat') lat += delta;
      else lng += delta;
    }
    coordinates.push([lat * factor, lng * factor]);
  }
  return coordinates;
}

// Колонен формат: vehicles[0..11] са колони; позицията е полилиния в колона 8.
function decodeVehicles(columns) {
  if (!Array.isArray(columns) || columns.length < 12) return [];
  const locations = decodePolyline(columns[8] || '');
  return locations.map((location, k) => {
    const v = (field) => (columns[field] ? columns[field][k] : null);
    const route = normalizeRoute(Array.isArray(v(3)) ? v(3) : null);
    const lineId = typeof v(3) === 'string' ? v(3) : route?.id ?? null;
    return {
      id: v(0),
      type: route?.type ?? typeOf(v(1)),
      label: v(2),
      lineId,
      line: route?.name ?? (typeof v(3) === 'string' ? v(3) : ''),
      color: route?.color ?? '#6c757d',
      brigade: v(4),
      destination: text(v(5)),
      delayMs: v(7),
      lat: location[0],
      lng: location[1],
      bearing: v(9),
      speed: v(10),
      updatedAt: v(11),
    };
  });
}

const feeds = new Map(); // city -> { socket, vehicles, frameAt, lastRequested, status }

function openFeed(city) {
  const feed = {
    socket: null,
    vehicles: [],
    frameAt: null,
    lastRequested: Date.now(),
    status: 'connecting',
    retryTimer: null,
    attempts: 0,
  };
  feeds.set(city, feed);

  const connect = () => {
    const socket = new WebSocket(`${UPSTREAM_WS}/${city}`);
    socket.binaryType = 'arraybuffer';
    feed.socket = socket;

    socket.onopen = () => {
      feed.status = 'live';
      feed.attempts = 0;
    };

    socket.onmessage = (event) => {
      try {
        const raw = typeof event.data === 'string' ? event.data : zlib.gunzipSync(Buffer.from(event.data)).toString('utf8');
        const frame = JSON.parse(raw);
        const vehicles = decodeVehicles(frame.vehicles);
        feed.vehicles = vehicles;
        feed.frameAt = Date.now();
        feed.status = vehicles.length ? 'live' : 'no-data';
      } catch {
        feed.status = 'error';
      }
    };

    socket.onerror = () => {
      feed.status = 'error';
    };

    socket.onclose = () => {
      if (feeds.get(city) !== feed) return; // затворено от нас
      feed.status = 'reconnecting';
      feed.attempts += 1;
      const delay = Math.min(2000 * 2 ** feed.attempts, 30_000);
      feed.retryTimer = setTimeout(connect, delay);
    };
  };

  connect();
  return feed;
}

function touchFeed(city) {
  const feed = feeds.get(city);
  if (feed) {
    feed.lastRequested = Date.now();
    return feed;
  }
  return openFeed(city);
}

function closeFeed(city) {
  const feed = feeds.get(city);
  if (!feed) return;
  feeds.delete(city);
  clearTimeout(feed.retryTimer);
  try {
    feed.socket?.close();
  } catch {
    // вече затворен
  }
}

// Затваряме неизползваните връзки, за да не държим отворени връзки към източника.
setInterval(() => {
  for (const [city, feed] of feeds) {
    if (Date.now() - feed.lastRequested > FEED_IDLE_MS) closeFeed(city);
  }
}, 30_000).unref();

function vehicles(city) {
  const feed = touchFeed(city);
  return {
    status: feed.status,
    updatedAt: feed.frameAt,
    vehicles: feed.vehicles,
  };
}

// ----- HTTP обработчик -----

// Връща true, ако заявката е към транспортния API.
async function handle(req, res, url, send) {
  if (!url.pathname.startsWith('/api/transit')) return false;
  if (req.method !== 'GET') return send(res, 405, { error: 'Методът не е позволен.' }), true;

  const parts = url.pathname.split('/').filter(Boolean); // api, transit, ...
  try {
    if (parts[2] === 'cities' && parts.length === 3) {
      return send(res, 200, { cities: await citiesWithCenter() }), true;
    }

    const city = parts[2];
    if (!CITY_IDS.has(city)) return send(res, 404, { error: 'Непознат град.' }), true;

    if (parts[3] === 'network' && parts.length === 4) {
      const data = await network(city);
      if (!data) return send(res, 502, { error: 'Каталогът не е наличен.' }), true;
      return send(res, 200, data), true;
    }

    if (parts[3] === 'departures' && parts[4]) {
      const list = await departures(city, parts[4], Number(url.searchParams.get('limit')) || 12);
      if (!list) return send(res, 404, { error: 'Спирката не е намерена.' }), true;
      return send(res, 200, { stopId: parts[4], departures: list, fetchedAt: Date.now() }), true;
    }

    if (parts[3] === 'vehicles' && parts.length === 4) {
      return send(res, 200, vehicles(city)), true;
    }

    return send(res, 404, { error: 'Не е намерено.' }), true;
  } catch (err) {
    console.error('transit:', err.message);
    return send(res, 502, { error: 'Източникът на транспортни данни не отговаря.' }), true;
  }
}

module.exports = { handle, CITIES, decodePolyline };
