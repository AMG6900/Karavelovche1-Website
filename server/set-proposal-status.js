// Решение на общината по предложение: review (проверка), voting (гласуване), approved или rejected.
// При voting се създава проект в статус „гласуване“, по който гражданите от квартала гласуват.
// Отхвърлянето изисква причина, която се показва на всички.
// Чакащите предложения: SELECT id, title, status, created_at FROM egrad.project_proposal WHERE status IN ('signatures', 'review') ORDER BY created_at;
// Изпълнение: npm run admin:proposal -- <id> <review|voting|approved|rejected> [причина или срок за гласуване в дни]
const db = require('./db');

const STATUSES = ['review', 'voting', 'approved', 'rejected'];

async function main() {
  const [idArg, status, extra] = process.argv.slice(2);
  const id = Number(idArg);
  if (!Number.isInteger(id) || !STATUSES.includes(status)) {
    throw new Error(`Употреба: npm run admin:proposal -- <id> <${STATUSES.join('|')}> [причина]`);
  }
  if (status === 'rejected' && !extra) throw new Error('Отхвърлянето изисква причина.');

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows: [proposal] } = await client.query('SELECT * FROM egrad.project_proposal WHERE id = $1 FOR UPDATE', [id]);
    if (!proposal) throw new Error('Няма предложение с това ID.');
    if (proposal.status === 'signatures') throw new Error('Предложението още събира подписи. Първо трябва да достигне прага.');

    await client.query(
      'UPDATE egrad.project_proposal SET status = $1, decision_note = COALESCE($2, decision_note) WHERE id = $3',
      [status, status === 'rejected' ? extra : null, id],
    );

    if (status === 'voting') {
      // Срокът за гласуване е в дни (по подразбиране 30); проектът е в квартала на предложението.
      const days = Number(extra) > 0 ? Number(extra) : 30;
      await client.query(
        `INSERT INTO egrad.project (neighborhood_id, title, place, description, cost_eur, deadline, status, proposal_id)
         SELECT $1, $2, $3, $4, $5, current_date + make_interval(days => $6::int), 'voting', $7
         WHERE NOT EXISTS (SELECT 1 FROM egrad.project WHERE proposal_id = $7)`,
        [proposal.neighborhood_id, proposal.title, proposal.place, proposal.description, proposal.estimated_cost_eur, days, id],
      );
    }
    await client.query('COMMIT');
    console.log(`Предложение ${id}: ${status}.`);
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
