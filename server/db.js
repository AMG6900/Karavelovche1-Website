// Общ пул към PostgreSQL (схема egrad). Адресът е в DATABASE_URL.
const { Pool } = require('pg');

const db = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 3000 });
db.on('error', () => console.error('PostgreSQL connection lost'));

module.exports = db;
