// Зарежда проверените квартали от server/neighborhoods.csv (колони city,name).
// За всеки град от файла списъкът в базата се привежда до файла: квартали, които ги няма във файла, се премахват,
// а новите се добавят. Градовете, които не са във файла, не се пипат.
// Изпълнение: npm run db:load-neighborhoods [път/до/файла.csv]
const fs = require('node:fs');
const path = require('node:path');
const db = require('./db');

const FILE = process.argv[2] || path.join(__dirname, 'neighborhoods.csv');

function parse(text) {
  const [header, ...lines] = text.split(/\r?\n/).filter((line) => line.trim());
  if (header.trim() !== 'city,name') throw new Error('Заглавието на файла трябва да е „city,name“.');
  const byCity = new Map();
  lines.forEach((line, i) => {
    const comma = line.indexOf(',');
    if (comma < 0) throw new Error(`Ред ${i + 2}: липсва запетая.`);
    const city = line.slice(0, comma).trim();
    const name = line.slice(comma + 1).trim();
    if (!city || !name) throw new Error(`Ред ${i + 2}: празен град или квартал.`);
    if (!byCity.has(city)) byCity.set(city, new Set());
    byCity.get(city).add(name);
  });
  return byCity;
}

async function main() {
  const byCity = parse(fs.readFileSync(FILE, 'utf8'));
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    for (const [cityName, names] of byCity) {
      const { rows } = await client.query('SELECT id FROM egrad.city WHERE name = $1', [cityName]);
      if (!rows[0]) throw new Error(`Град „${cityName}“ го няма в базата.`);
      const list = [...names];
      const removed = await client.query(
        'DELETE FROM egrad.neighborhood WHERE city_id = $1 AND NOT (name = ANY($2::text[]))',
        [rows[0].id, list],
      );
      let added = 0;
      for (const name of list) {
        const { rowCount } = await client.query(
          'INSERT INTO egrad.neighborhood (city_id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [rows[0].id, name],
        );
        added += rowCount;
      }
      console.log(`${cityName}: в списъка ${list.length}, премахнати ${removed.rowCount}, добавени ${added}`);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

main()
  .then(() => {
    console.log('Квартალите са заредени.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Зареждането не успя:', err.message);
    process.exit(1);
  })
  .finally(() => db.end());
