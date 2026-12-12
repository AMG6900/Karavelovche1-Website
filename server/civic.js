// Гражданските данни на „е-Град“: теми, лента, проекти, мисии, обсъждания, анкети, сигнали и производства.
// Всичко се чете и записва в схема egrad. Правилата (веднъж на гражданин, отписване до потвърждение) са тук.
const db = require('./db');
const { nearbyStops } = require('./transit');

const REPORT_CATEGORIES = ['осветление', 'тротоар', 'табела', 'друго'];

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Текст с дължина в интервала; връща изчистения текст или null.
const boundedText = (value, min, max) => {
  const s = typeof value === 'string' ? value.trim() : '';
  return s.length >= min && s.length <= max ? s : null;
};

const toId = (value) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, 'Не е намерено.');
  return n;
};

// ----- Теми и известия -----

async function topics() {
  const { rows } = await db.query('SELECT code AS id, label FROM egrad.topic ORDER BY position, code');
  return rows;
}

// Избраните от гражданина теми и мисии, в които е записан.
async function me(userId) {
  const [subs, signups] = await Promise.all([
    db.query('SELECT topic_code FROM egrad.subscription WHERE user_id = $1 ORDER BY topic_code', [userId]),
    db.query("SELECT mission_id FROM egrad.signup WHERE user_id = $1 AND status <> 'rejected' ORDER BY mission_id", [userId]),
  ]);
  const { rows: contactRows } = await db.query('SELECT kind, value FROM egrad.user_contact WHERE user_id = $1', [userId]);
  const { rows: hood } = await db.query(
    'SELECT n.name FROM egrad.users u LEFT JOIN egrad.neighborhood n ON n.id = u.neighborhood_id WHERE u.id = $1',
    [userId],
  );
  return {
    topics: subs.rows.map((r) => r.topic_code),
    missionIds: signups.rows.map((r) => r.mission_id),
    neighborhood: hood[0]?.name ?? null,
    contacts: {
      email: contactRows.find((c) => c.kind === 'email')?.value ?? null,
      phone: contactRows.find((c) => c.kind === 'phone')?.value ?? null,
    },
  };
}

async function setTopics(userId, codes) {
  await db.query(
    'DELETE FROM egrad.subscription WHERE user_id = $1 AND NOT (topic_code = ANY($2::text[]))',
    [userId, codes],
  );
  await db.query(
    `INSERT INTO egrad.subscription (user_id, topic_code)
     SELECT $1, code FROM egrad.topic WHERE code = ANY($2::text[])
     ON CONFLICT DO NOTHING`,
    [userId, codes],
  );
}

// Квартали на град за избор при регистрация (от импорта: db:import-neighborhoods).
async function neighborhoods(cityId) {
  const { rows } = await db.query('SELECT id, name FROM egrad.neighborhood WHERE city_id = $1 ORDER BY name', [cityId]);
  return rows;
}

// Известия на гражданина. Записите се създават от базата (триггери), а тук се показват само темите, към които е абониран.
async function feed(userId) {
  const { rows } = await db.query(
    `SELECT n.id, n.topic_code AS topic, n.title, n.body AS summary, n.created_at AS date, (n.read_at IS NULL) AS unread
     FROM egrad.notification n
     JOIN egrad.subscription s ON s.user_id = n.user_id AND s.topic_code = n.topic_code
     WHERE n.user_id = $1
     ORDER BY n.created_at DESC, n.id DESC
     LIMIT 100`,
    [userId],
  );
  return rows;
}

// ----- Проекти и мисии -----

const PROJECT_SQL = `SELECT p.id, p.title, p.place, p.description, p.status, p.lat, p.lng,
    to_char(p.deadline, 'YYYY-MM-DD') AS deadline,
    p.cost_eur::float8 AS cost,
    COALESCE((SELECT SUM(g.amount_eur) FROM egrad.pledge g WHERE g.project_id = p.id), 0)::float8 AS funded,
    (SELECT COUNT(*) FROM egrad.vote v WHERE v.project_id = p.id)::int AS votes,
    (SELECT n.city_id FROM egrad.neighborhood n WHERE n.id = p.neighborhood_id) AS "cityId"
  FROM egrad.project p`;

// Проектите. Гласуването е разрешено само в статус „гласуване“ и само за граждани от квартала на проекта.
async function projects(userId) {
  const { rows } = await db.query(
    `SELECT p.id, p.title, p.place, p.description, p.status,
       to_char(p.deadline, 'YYYY-MM-DD') AS deadline,
       p.cost_eur::float8 AS cost,
       COALESCE((SELECT SUM(g.amount_eur) FROM egrad.pledge g WHERE g.project_id = p.id), 0)::float8 AS funded,
       (SELECT COUNT(*) FROM egrad.vote v WHERE v.project_id = p.id)::int AS votes,
       EXISTS (SELECT 1 FROM egrad.vote v WHERE v.project_id = p.id AND v.user_id = $1::integer) AS voted,
       (p.status = 'voting' AND $1::integer IS NOT NULL
         AND p.neighborhood_id IS NOT DISTINCT FROM (SELECT u.neighborhood_id FROM egrad.users u WHERE u.id = $1::integer)) AS votable
     FROM egrad.project p ORDER BY p.deadline, p.id`,
    [userId ?? null],
  );
  return rows;
}

const MISSION_SQL = `SELECT m.id, m.project_id AS "projectId", m.title, m.description,
    m.when_slot AS "when", m.duration_min AS "durationMin", m.access, m.skills, m.spots,
    (SELECT COUNT(*) FROM egrad.signup s WHERE s.mission_id = m.id AND s.status <> 'rejected')::int AS taken,
    EXISTS (SELECT 1 FROM egrad.signup s WHERE s.mission_id = m.id AND s.user_id = $1::integer AND s.status <> 'rejected') AS joined
  FROM egrad.mission m`;

async function missions(userId, suffix = 'ORDER BY m.id', params = []) {
  const { rows } = await db.query(`${MISSION_SQL} ${suffix}`, [userId, ...params]);
  return rows;
}

// Детайл на проект: мисиите му и спирките в радиус от 500 м (ако проектът има координати).
async function projectDetail(userId, id) {
  const { rows } = await db.query(`${PROJECT_SQL} WHERE p.id = $1`, [id]);
  const row = rows[0];
  if (!row) throw new HttpError(404, 'Проектът не е намерен.');

  const transport =
    row.lat != null && row.lng != null && row.cityId
      ? await nearbyStops(row.cityId, row.lat, row.lng)
      : [];
  const project = { ...row };
  delete project.cityId;
  delete project.lat;
  delete project.lng;

  return { project, missions: await missions(userId, 'WHERE m.project_id = $2 ORDER BY m.id', [id]), transport };
}

// Записване и отписване. Отписване е възможно само докато записването не е потвърдено.
async function setSignup(userId, missionId, join) {
  const { rows: mission } = await db.query('SELECT id FROM egrad.mission WHERE id = $1', [missionId]);
  if (!mission[0]) throw new HttpError(404, 'Мисията не е намерена.');

  if (join) {
    const { rows: existing } = await db.query(
      "SELECT 1 FROM egrad.signup WHERE user_id = $1 AND mission_id = $2 AND status <> 'rejected'",
      [userId, missionId],
    );
    if (existing[0]) throw new HttpError(409, 'Вече сте записани за тази мисия.');

    const { rowCount } = await db.query(
      `INSERT INTO egrad.signup (user_id, mission_id, status)
       SELECT $1, m.id, 'requested' FROM egrad.mission m
       WHERE m.id = $2 AND (
         SELECT COUNT(*) FROM egrad.signup s WHERE s.mission_id = m.id AND s.status <> 'rejected'
       ) < m.spots
       ON CONFLICT (user_id, mission_id) DO UPDATE SET status = 'requested'
         WHERE egrad.signup.status = 'rejected'`,
      [userId, missionId],
    );
    if (rowCount === 0) throw new HttpError(409, 'Няма свободни места.');
  } else {
    const { rowCount } = await db.query(
      "DELETE FROM egrad.signup WHERE user_id = $1 AND mission_id = $2 AND status = 'requested'",
      [userId, missionId],
    );
    if (rowCount === 0) throw new HttpError(409, 'Записването може да се отмени само докато не е потвърдено.');
  }
  return { missionIds: (await me(userId)).missionIds };
}

// ----- Обсъждания -----

async function consultations() {
  const { rows } = await db.query(
    `SELECT c.id, c.title, c.summary, to_char(c.deadline, 'YYYY-MM-DD') AS deadline, c.project_id AS "projectId",
       (SELECT COUNT(*) FROM egrad.consultation_comment cc WHERE cc.consultation_id = c.id)::int AS comments
     FROM egrad.consultation c ORDER BY c.deadline, c.id`,
  );
  return rows;
}

// ----- Анкети -----

async function polls(userId) {
  const { rows } = await db.query(
    `SELECT p.id, p.title, p.question, to_char(p.ends_at, 'YYYY-MM-DD') AS "endsAt",
       (p.ends_at >= current_date) AS open,
       (SELECT COUNT(*) FROM egrad.poll_vote v WHERE v.poll_id = p.id)::int AS voted,
       (SELECT v.option_id FROM egrad.poll_vote v WHERE v.poll_id = p.id AND v.user_id = $1::integer) AS "myOptionId"
     FROM egrad.poll p ORDER BY p.ends_at DESC, p.id`,
    [userId],
  );
  const { rows: options } = await db.query('SELECT id, poll_id, label FROM egrad.poll_option ORDER BY poll_id, position');
  return rows.map(({ ...poll }) => ({
    ...poll,
    options: options.filter((o) => o.poll_id === poll.id).map((o) => ({ id: o.id, label: o.label })),
  }));
}

async function vote(userId, pollId, optionId) {
  const { rows } = await db.query(
    `INSERT INTO egrad.poll_vote (poll_id, user_id, option_id)
     SELECT o.poll_id, $2::integer, o.id
     FROM egrad.poll_option o JOIN egrad.poll p ON p.id = o.poll_id
     WHERE o.id = $3 AND o.poll_id = $1 AND p.ends_at >= current_date
     ON CONFLICT (poll_id, user_id) DO NOTHING
     RETURNING option_id`,
    [pollId, userId, optionId],
  );
  if (!rows[0]) throw new HttpError(409, 'Гласуването не е възможно: вече сте гласували, анкетата е затворена или опцията е невалидна.');
  return { ok: true };
}

// ----- Сигнали и производства -----

async function cases(userId) {
  const { rows } = await db.query(
    `SELECT id, title, authority, status, step, to_char(submitted_at, 'YYYY-MM-DD') AS submitted
     FROM egrad.admin_case WHERE user_id = $1 ORDER BY submitted_at DESC, id DESC`,
    [userId],
  );
  return rows;
}

const REPORT_SQL = `SELECT id, category, place, description, status, created_at AS "createdAt" FROM egrad.report`;

async function reports(userId) {
  const { rows } = await db.query(`${REPORT_SQL} WHERE user_id = $1 ORDER BY created_at DESC, id DESC`, [userId]);
  return rows;
}

async function createReport(userId, body) {
  const category = REPORT_CATEGORIES.includes(body.category) ? body.category : null;
  const place = boundedText(body.place, 2, 200);
  const description = boundedText(body.description, 5, 1000);
  if (!category || !place || !description) throw new HttpError(400, 'Попълнете категория, локация и описание.');

  const { rows } = await db.query(
    `INSERT INTO egrad.report (user_id, category, place, description) VALUES ($1, $2, $3, $4)
     RETURNING id, category, place, description, status, created_at AS "createdAt"`,
    [userId, category, place, description],
  );
  return rows[0];
}

// ----- Предложения за квартални проекти -----

const PROPOSAL_CATEGORIES = ['Инфраструктура', 'Зелени площи', 'Спорт и деца', 'Сигурност и осветление', 'Друго'];
const ACTIVE_PROPOSAL_STATUSES = ['signatures', 'review', 'voting'];

async function proposalRules() {
  const { rows } = await db.query('SELECT key, value::float8 AS value FROM egrad.proposal_rule');
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// Подписите, нужни за допускане: процент от гражданите в квартала, но не по-малко от минимума.
async function signatureThreshold(neighborhoodId) {
  const rules = await proposalRules();
  const { rows: [count] } = await db.query('SELECT COUNT(*)::int AS n FROM egrad.users WHERE neighborhood_id = $1', [neighborhoodId]);
  return Math.max(rules.signature_min, Math.ceil((rules.signature_percent / 100) * count.n));
}

// Предложенията на квартала на гражданина. Авторът не се показва.
async function proposals(userId) {
  const { rows: [me] } = await db.query('SELECT neighborhood_id FROM egrad.users WHERE id = $1', [userId]);
  if (!me?.neighborhood_id) return [];
  const threshold = await signatureThreshold(me.neighborhood_id);
  const { rows } = await db.query(
    `SELECT p.id, p.title, p.place, p.category, p.category_other AS "categoryOther", p.estimated_cost_eur::float8 AS cost,
       p.status, p.decision_note AS "decisionNote", p.created_at AS "createdAt",
       (SELECT COUNT(*) FROM egrad.proposal_signature s WHERE s.proposal_id = p.id)::int AS signatures,
       EXISTS (SELECT 1 FROM egrad.proposal_signature s WHERE s.proposal_id = p.id AND s.user_id = $2::integer) AS signed
     FROM egrad.project_proposal p WHERE p.neighborhood_id = $1
     ORDER BY p.created_at DESC, p.id DESC LIMIT 100`,
    [me.neighborhood_id, userId],
  );
  return rows.map((r) => ({ ...r, threshold }));
}

// Подписване на предложение от граждани на същия квартал. При достигане на прага предложението отива към общината.
async function signProposal(user, id) {
  const { rows: [proposal] } = await db.query(
    `SELECT p.id, p.status, p.neighborhood_id, p.created_at FROM egrad.project_proposal p WHERE p.id = $1`,
    [id],
  );
  if (!proposal || proposal.neighborhood_id !== user.neighborhoodId) throw new HttpError(404, 'Предложението не е намерено.');
  if (proposal.status !== 'signatures') throw new HttpError(409, 'Предложението вече не събира подписи.');
  const rules = await proposalRules();
  const { rows: [open] } = await db.query(
    `SELECT created_at + make_interval(days => $2::int) > now() AS open FROM egrad.project_proposal WHERE id = $1`,
    [id, rules.signature_days],
  );
  if (!open?.open) throw new HttpError(409, 'Срокът за подписи е изтекъл.');

  await db.query(
    'INSERT INTO egrad.proposal_signature (proposal_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [id, user.id],
  );
  const { rows: [count] } = await db.query('SELECT COUNT(*)::int AS n FROM egrad.proposal_signature WHERE proposal_id = $1', [id]);
  const threshold = await signatureThreshold(user.neighborhoodId);
  if (count.n >= threshold) {
    await db.query("UPDATE egrad.project_proposal SET status = 'review' WHERE id = $1 AND status = 'signatures'", [id]);
  }
  return { signed: true, signatures: count.n, threshold };
}

// Гласуване за проект в статус „гласуване“: само граждани от квартала на проекта, по веднъж.
async function voteForProject(user, id) {
  const { rows: [project] } = await db.query('SELECT status, neighborhood_id FROM egrad.project WHERE id = $1', [id]);
  if (!project) throw new HttpError(404, 'Проектът не е намерен.');
  if (project.status !== 'voting') throw new HttpError(409, 'Гласуването по този проект е приключило.');
  if (project.neighborhood_id !== user.neighborhoodId) throw new HttpError(403, 'Гласувате само за проекти в своя квартал.');
  await db.query('INSERT INTO egrad.vote (user_id, project_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [user.id, id]);
  const { rows: [count] } = await db.query('SELECT COUNT(*)::int AS n FROM egrad.vote WHERE project_id = $1', [id]);
  return { voted: true, votes: count.n };
}

async function createProposal(user, body) {
  if (!user.neighborhoodId) throw new HttpError(400, 'Изберете квартал в профила си, за да подадете предложение.');
  const rules = await proposalRules();
  const title = boundedText(body.title, 10, 120);
  const description = boundedText(body.description, 50, 2000);
  const place = boundedText(body.place, 3, 200);
  const beneficiaries = boundedText(body.beneficiaries, 5, 300);
  const category = PROPOSAL_CATEGORIES.includes(body.category) ? body.category : null;
  const categoryOther = category === 'Друго' ? boundedText(body.categoryOther, 3, 60) : null;
  if (!title || !description || !place || !beneficiaries || !category || (category === 'Друго' && !categoryOther)) {
    throw new HttpError(400, 'Попълнете всички полета с необходимата дължина.');
  }
  const cost = Number(body.estimatedCostEur);
  if (!Number.isInteger(cost) || cost < rules.min_cost_eur || cost > rules.max_cost_eur) {
    throw new HttpError(400, `Стойността трябва да е цяло число между ${rules.min_cost_eur} и ${rules.max_cost_eur} €.`);
  }
  if (body.consent !== true) throw new HttpError(400, 'Нужно е съгласие за обработка на данните.');

  const { rows: duplicate } = await db.query(
    'SELECT 1 FROM egrad.project_proposal WHERE neighborhood_id = $1 AND lower(title) = lower($2) AND status = ANY($3::text[])',
    [user.neighborhoodId, title, ACTIVE_PROPOSAL_STATUSES],
  );
  if (duplicate[0]) throw new HttpError(409, 'Вече има активно предложение със същото заглавие в квартала.');

  const { rows } = await db.query(
    `INSERT INTO egrad.project_proposal (user_id, neighborhood_id, title, description, place, estimated_cost_eur, beneficiaries, category, category_other)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id, title, place, category, category_other AS "categoryOther", estimated_cost_eur::float8 AS cost, status, created_at AS "createdAt"`,
    [user.id, user.neighborhoodId, title, description, place, cost, beneficiaries, category, categoryOther],
  );
  return rows[0];
}

// ----- HTTP -----

// [метод, шаблон, изисква вход, обработчик]
const ROUTES = [
  ['GET', /^\/api\/topics$/, false, async () => ({ topics: await topics() })],
  ['GET', /^\/api\/cities\/([a-z0-9-]+)\/neighborhoods$/, false, async ({ params }) => ({ neighborhoods: await neighborhoods(params[0]) })],
  ['GET', /^\/api\/proposal-rules$/, false, async () => {
    const rules = await proposalRules();
    return { minCostEur: rules.min_cost_eur, maxCostEur: rules.max_cost_eur, categories: PROPOSAL_CATEGORIES };
  }],
  ['GET', /^\/api\/proposals$/, true, async ({ user }) => ({ proposals: await proposals(user.id) })],
  ['POST', /^\/api\/proposals$/, true, async ({ user, body }) => ({ proposal: await createProposal(user, body) })],
  ['GET', /^\/api\/feed$/, true, async ({ user }) => ({ items: await feed(user.id) })],
  ['POST', /^\/api\/notifications\/read$/, true, async ({ user }) => {
    await db.query('UPDATE egrad.notification SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [user.id]);
    return { ok: true };
  }],
  ['PUT', /^\/api\/me\/topics$/, true, async ({ user, body }) => {
    if (!Array.isArray(body.topics) || !body.topics.every((t) => typeof t === 'string')) {
      throw new HttpError(400, 'Невалидни теми.');
    }
    await setTopics(user.id, body.topics);
    return me(user.id);
  }],
  ['GET', /^\/api\/projects$/, false, async ({ user }) => ({ projects: await projects(user?.id ?? null) })],
  ['POST', /^\/api\/projects\/(\d+)\/vote$/, true, async ({ user, params }) => voteForProject(user, toId(params[0]))],
  ['POST', /^\/api\/proposals\/(\d+)\/sign$/, true, async ({ user, params }) => signProposal(user, toId(params[0]))],
  ['GET', /^\/api\/projects\/(\d+)$/, false, async ({ user, params }) => projectDetail(user?.id ?? null, toId(params[0]))],
  ['GET', /^\/api\/missions$/, false, async ({ user }) => ({ missions: await missions(user?.id ?? null) })],
  ['POST', /^\/api\/missions\/(\d+)\/signup$/, true, async ({ user, params }) => setSignup(user.id, toId(params[0]), true)],
  ['DELETE', /^\/api\/missions\/(\d+)\/signup$/, true, async ({ user, params }) => setSignup(user.id, toId(params[0]), false)],
  ['GET', /^\/api\/consultations$/, false, async () => ({ consultations: await consultations() })],
  ['GET', /^\/api\/polls$/, false, async ({ user }) => ({ polls: await polls(user?.id ?? null) })],
  ['POST', /^\/api\/polls\/(\d+)\/vote$/, true, async ({ user, params, body }) => {
    const optionId = Number(body.optionId);
    if (!Number.isInteger(optionId)) throw new HttpError(400, 'Изберете отговор.');
    return vote(user.id, toId(params[0]), optionId);
  }],
  ['GET', /^\/api\/cases$/, true, async ({ user }) => ({ cases: await cases(user.id) })],
  ['GET', /^\/api\/reports$/, true, async ({ user }) => ({ reports: await reports(user.id) })],
  ['POST', /^\/api\/reports$/, true, async ({ user, body }) => ({ report: await createReport(user.id, body) })],
];

// Връща true, ако заявката е обработена тук.
async function handle(req, res, url, send, ctx) {
  const match = ROUTES.map(([method, pattern, auth, run]) => ({ method, pattern, auth, run }))
    .find((r) => r.method === req.method && r.pattern.test(url.pathname));
  if (!match) return false;

  const user = await ctx.currentUser(req);
  if (match.auth && !user) return send(res, 401, { error: 'Нямате активна сесия.' }), true;

  try {
    const body = req.method === 'POST' || req.method === 'PUT' ? await ctx.readJson(req) : {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Невалидна заявка.');
    const params = url.pathname.match(match.pattern).slice(1);
    return send(res, 200, await match.run({ user, params, body })), true;
  } catch (err) {
    if (err instanceof HttpError) return send(res, err.status, { error: err.message }), true;
    throw err;
  }
}

module.exports = { handle, me, HttpError };
