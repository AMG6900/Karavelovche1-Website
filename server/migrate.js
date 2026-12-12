// Създава или допълва таблиците в схема egrad (server/schema.sql). Безопасно за повторно изпълнение.
// Изпълнение: npm run db:migrate
const fs = require('node:fs');
const path = require('node:path');
const db = require('./db');

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await db.query(sql);
  await db.query(fs.readFileSync(path.join(__dirname, 'auth-schema.sql'), 'utf8'));
  console.log('Схема egrad е готова.');
}

main()
  .catch((err) => {
    console.error('Миграцията не успя:', err.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
