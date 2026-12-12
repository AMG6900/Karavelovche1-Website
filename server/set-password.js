// Администраторско задаване на нова парола след заявка от гражданин. Изпълнява се само на сървъра.
// Чакащите заявки: SELECT u.contact, r.reason, r.hint, r.created_at FROM egrad.account_request r JOIN egrad.users u ON u.id = r.user_id WHERE r.kind = 'password' AND r.status = 'pending';
// Изпълнение: npm run admin:set-password -- <имейл или телефон> <нова парола>
// Паролата остава в историята на командите; за по-сигурно задаване изтрийте реда от историята.
const bcrypt = require('bcrypt');
const db = require('./db');
const { passwordValid } = require('./auth');

const COST = 12;

function normalize(value) {
  const trimmed = value.trim();
  return trimmed.includes('@') ? trimmed.toLowerCase() : trimmed.replace(/[\s()-]/g, '');
}

async function main() {
  const [contactArg, password] = process.argv.slice(2);
  if (!contactArg || !password) throw new Error('Употреба: npm run admin:set-password -- <имейл или телефон> <нова парола>');
  if (!passwordValid(password)) throw new Error('Паролата трябва да е поне 12 знака и най-много 72 UTF-8 байта.');

  const contact = normalize(contactArg);
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT u.id FROM egrad.user_contact c JOIN egrad.users u ON u.id = c.user_id WHERE c.value = $1',
      [contact],
    );
    if (!rows[0]) throw new Error('Няма профил с този контакт.');
    const hash = await bcrypt.hash(password, COST);
    await client.query('UPDATE egrad.users SET password_hash = $1 WHERE id = $2', [hash, rows[0].id]);
    await client.query('DELETE FROM egrad.sessions WHERE user_id = $1', [rows[0].id]);
    await client.query("UPDATE egrad.account_request SET status = 'resolved' WHERE user_id = $1 AND kind = 'password' AND status = 'pending'", [rows[0].id]);
    await client.query('COMMIT');
    console.log('Паролата е зададена. Активните сесии на профила са прекратени.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err.message);
    process.exit(1);
  })
  .finally(() => db.end());
