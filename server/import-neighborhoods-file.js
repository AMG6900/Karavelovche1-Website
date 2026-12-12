// Импорт на квартали от офлайн извлечение на OpenStreetMap, без интернет заявки.
// Файлът е GeoJSON Seq (по един обект на ред). Подготовка на сървъра с osmium-tool:
//   osmium tags-filter bulgaria-latest.osm.pbf n/place=neighbourhood,suburb,quarter w/place=neighbourhood,suburb,quarter r/place=neighbourhood,suburb,quarter -o quarters.osm.pbf
//   osmium export quarters.osm.pbf -f geojsonseq -o quarters.geojsonseq
// Всеки квартал се присвоява на най-близкия град в egrad.city, ако е в радиус NEIGHBORHOOD_RADIUS_M (по подразбиране 10000 м).
// Записите се добавят, не се трият. Изпълнение: npm run db:import-neighborhoods -- /път/до/quarters.geojsonseq
const fs = require('node:fs');
const readline = require('node:readline');
const db = require('./db');

const RADIUS_M = Number(process.env.NEIGHBORHOOD_RADIUS_M || 10000);
// Жилищните квартали се записват като „ж.к. Име“ или „кв. Име“ (вариантите „жк.“, „Кв.“ и т.н. се привеждат).
// „Център“ е изключение. Улици, булеварди, площади, махали, местности, промишлени зони и обекти се пропускат.
function normalizeQuarter(raw) {
  const name = raw.replace(/\s+/g, ' ').trim();
  const block = name.match(/^ж\s*\.?\s*к\s*\.?\s*(\S.*)$/i);
  if (block) return `ж.к. ${block[1].trim()}`;
  const quarter = name.match(/^кв\.\s*(\S.*)$/i);
  if (quarter) return `кв. ${quarter[1].trim()}`;
  return name === 'Център' ? name : null;
}
// БДЖ е транспортен оператор в каталога на източника, не населено място, затова квартали не се търсят за него.
const EXCLUDED_CITY_NAMES = ['БДЖ'];

const toRad = (degrees) => (degrees * Math.PI) / 180;

function distanceM(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

// Център на обекта: самата точка или средното на всички координати на контура.
function centroid(geometry) {
  if (!geometry) return null;
  if (geometry.type === 'Point') return { lng: geometry.coordinates[0], lat: geometry.coordinates[1] };
  const points = [];
  const collect = (node) => {
    if (typeof node[0] === 'number') points.push(node);
    else node.forEach(collect);
  };
  collect(geometry.coordinates);
  if (!points.length) return null;
  const sum = points.reduce((acc, [lng, lat]) => ({ lng: acc.lng + lng, lat: acc.lat + lat }), { lng: 0, lat: 0 });
  return { lng: sum.lng / points.length, lat: sum.lat / points.length };
}

async function readQuarters(file, cities) {
  const byCity = new Map(cities.map((city) => [city.id, new Set()]));
  const reader = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  let read = 0;
  for await (const raw of reader) {
    // GeoJSON Seq започва всеки ред със символа RS (\x1e).
    const line = raw.replace(/^\x1e/, '').trim();
    if (!line) continue;
    let feature;
    try {
      feature = JSON.parse(line);
    } catch {
      continue;
    }
    const tags = feature.properties ?? {};
    const name = normalizeQuarter(tags['name:bg'] || tags.name || '');
    if (!name || name.length > 100) continue;
    const center = centroid(feature.geometry);
    if (!center) continue;

    let nearest = null;
    for (const city of cities) {
      const d = distanceM(center.lat, center.lng, city.lat, city.lng);
      if (d <= RADIUS_M && (!nearest || d < nearest.d)) nearest = { city, d };
    }
    if (!nearest) continue;
    byCity.get(nearest.city.id).add(name);
    read++;
  }
  return { byCity, read };
}

async function main(file) {
  if (!file) throw new Error('Укажете файла: npm run db:import-neighborhoods -- /път/до/quarters.geojsonseq');
  const { rows: cities } = await db.query(
    'SELECT id, name, lat, lng FROM egrad.city WHERE lat IS NOT NULL AND name <> ALL($1::text[]) ORDER BY name',
    [EXCLUDED_CITY_NAMES],
  );
  const { byCity, read } = await readQuarters(file, cities);
  console.log(`Прочетени квартали в радиус от градовете: ${read}`);

  const client = await db.connect();
  const failedCities = [];
  try {
    await client.query('BEGIN');
    for (const city of cities) {
      const names = [...byCity.get(city.id)];
      let added = 0;
      for (const name of names) {
        const { rowCount } = await client.query(
          'INSERT INTO egrad.neighborhood (city_id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [city.id, name],
        );
        added += rowCount;
      }
      console.log(`${city.name}: ${names.length} квартала, добавени нови: ${added}`);
      if (names.length === 0) failedCities.push(city.name);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  if (failedCities.length) console.warn(`Без квартали във файла: ${failedCities.join(', ')}.`);
}

main(process.argv[2])
  .then(() => {
    console.log('Импортът на квартали приключи.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Импортът на квартали не успя:', err.message);
    process.exit(1);
  })
  .finally(() => db.end());
