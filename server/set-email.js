// Администраторска смяна на имейла на профил. Изпълнява се само на сървъра.
// Чакащите заявки: SELECT u.contact, r.requested_email, r.reason FROM egrad.account_request r JOIN egrad.users u ON u.id = r.user_id WHERE r.kind = 'email' AND r.status = 'pending';
// Изпълнение: npm run admin:set-email -- <текущ имейл> <нов имейл>
const db = require('./db');
const { contactKind, normalizeContact } = require('./auth');

async function main() {
  const [currentArg, nextArg] = process.argv.slice(2);
  if (!currentArg || !nextArg) throw new Error('Употреба: npm run admin:set-email -- <текущ имейл> <нов имейл>');
  const current = normalizeContact(currentArg);
  const next = normalizeContact(nextArg);
  if (contactKind(next) !== 'email') throw new Error('Новият контакт трябва да е валиден имейл.');

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query("SELECT user_id FROM egrad.user_contact WHERE value = $1 AND kind = 'email'", [current]);
    if (!rows[0]) throw new Error('Няма профил с този имейл.');
    const userId = rows[0].user_id;
    await client.query("UPDATE egrad.user_contact SET value = $1 WHERE user_id = $2 AND kind = 'email'", [next, userId]);
    await client.query('UPDATE egrad.users SET contact = $1 WHERE id = $2', [next, userId]);
    await client.query("UPDATE egrad.account_request SET status = 'resolved' WHERE user_id = $1 AND kind = 'email' AND status = 'pending'", [userId]);
    await client.query('COMMIT');
    console.log('Имейлът е сменен.');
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
