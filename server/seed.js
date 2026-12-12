// Примерно съдържание за разработка: теми, новини, проекти, мисии, обсъждания, анкети и производства.
// Градовете и спирките не се създават тук – те идват от импорта на транспорта (server/import-transit.js).
// Проектите получават координати от реална спирка на същия град.
// Записите се създават само ако липсват, така че скриптът може да се изпълни повторно.
// Изпълнение: npm run db:seed
const db = require('./db');

const TOPICS = [
  { code: 'news', label: 'Новини от общината' },
  { code: 'repairs', label: 'Ремонти в квартала' },
  { code: 'consult', label: 'Обществени обсъждания' },
  { code: 'laws', label: 'Промени в законите' },
  { code: 'polls', label: 'Анкети' },
  { code: 'volunteer', label: 'Доброволчество' },
];

const POLLS = [
  {
    title: 'Приоритети за квартала през 2027 г.',
    question: 'Кое е най-важното за вашия квартал?',
    options: ['Осветление', 'Тротоари', 'Зеленина', 'Детски площадки'],
    endsInDays: 30,
  },
  {
    title: 'Работно време на административния център',
    question: 'Кога ви е най-удобно да посетите центъра?',
    options: ['Събота сутрин', 'Събота следобед', 'Не работя в събота'],
    endsInDays: 7,
  },
];

// Намира запис по ключ или го създава. Връща id и дали е създаден.
async function ensure(client, findSql, findParams, insertSql, insertParams) {
  const found = await client.query(findSql, findParams);
  if (found.rows[0]) return { id: found.rows[0].id, created: false };
  const inserted = await client.query(insertSql, insertParams);
  return { id: inserted.rows[0].id, created: true };
}

async function seedCity(client, city) {
  const hood = await ensure(
    client,
    'SELECT id FROM egrad.neighborhood WHERE city_id = $1 AND name = $2',
    [city.id, 'Център'],
    'INSERT INTO egrad.neighborhood (city_id, name) VALUES ($1, $2) RETURNING id',
    [city.id, 'Център'],
  );

  // Координатите на проекта са на реална спирка от каталога на града.
  const { rows: [anchor] } = await client.query(
    'SELECT lat, lng FROM egrad.transit_stop WHERE city_id = $1 ORDER BY id LIMIT 1',
    [city.id],
  );

  const projectTitle = `Осветление на пешеходната зона – ${city.name}`;
  const project = await ensure(
    client,
    'SELECT id FROM egrad.project WHERE title = $1',
    [projectTitle],
    `INSERT INTO egrad.project (neighborhood_id, title, place, description, lat, lng, cost_eur, deadline, status)
     VALUES ($1, $2, $3, $4, $5, $6, 4300, current_date + interval '180 days', 'voting') RETURNING id`,
    [
      hood.id,
      projectTitle,
      `Център, ${city.name}`,
      'Подмяна на осветителни тела и проверка на захранването по главната пешеходна улица.',
      anchor?.lat ?? null,
      anchor?.lng ?? null,
    ],
  );

  await ensure(
    client,
    'SELECT id FROM egrad.mission WHERE title = $1',
    [`Проверка на осветлението – ${city.name}`],
    `INSERT INTO egrad.mission (project_id, title, description, when_slot, duration_min, access, skills, spots)
     VALUES ($1, $2, $3, 'weekend', 60, 'walk', ARRAY['Без умения'], 4) RETURNING id`,
    [
      project.id,
      `Проверка на осветлението – ${city.name}`,
      'Снимка и попълване на чеклист: работещи лампи, повредени стълбове, табели.',
    ],
  );

  await ensure(
    client,
    'SELECT id FROM egrad.consultation WHERE title = $1',
    [`Обсъждане на проекта – ${city.name}`],
    `INSERT INTO egrad.consultation (project_id, title, summary, deadline)
     VALUES ($1, $2, $3, current_date + interval '60 days') RETURNING id`,
    [project.id, `Обсъждане на проекта – ${city.name}`, 'Предложения за осветление и безопасност по пътя до центъра.'],
  );

  await ensure(
    client,
    'SELECT id FROM egrad.news_item WHERE title = $1',
    [`Ремонт на тротоар – ${city.name}`],
    `INSERT INTO egrad.news_item (topic_code, neighborhood_id, title, summary)
     VALUES ('repairs', $1, $2, $3) RETURNING id`,
    [hood.id, `Ремонт на тротоар – ${city.name}`, 'Движението на пешеходците е ограничено за две седмици. Маршрутът за обход е указан на място.'],
  );

  await ensure(
    client,
    'SELECT id FROM egrad.news_item WHERE title = $1',
    [`Работно време на административния център – ${city.name}`],
    `INSERT INTO egrad.news_item (topic_code, neighborhood_id, title, summary)
     VALUES ('news', $1, $2, $3) RETURNING id`,
    [hood.id, `Работно време на административния център – ${city.name}`, 'Центърът работи и в събота от 9:00 до 12:00 ч.'],
  );
}

async function seedPolls(client) {
  for (const poll of POLLS) {
    const created = await ensure(
      client,
      'SELECT id FROM egrad.poll WHERE title = $1',
      [poll.title],
      `INSERT INTO egrad.poll (title, question, ends_at) VALUES ($1, $2, current_date + make_interval(days => $3)) RETURNING id`,
      [poll.title, poll.question, poll.endsInDays],
    );
    if (!created.created) continue;
    for (const [position, label] of poll.options.entries()) {
      await client.query(
        'INSERT INTO egrad.poll_option (poll_id, position, label) VALUES ($1, $2, $3)',
        [created.id, position, label],
      );
    }
  }
}

// Производства и сигнали за гражданите, които още нямат такива.
async function seedCitizenRecords(client) {
  const { rows: users } = await client.query(
    `SELECT u.id, u.city FROM egrad.users u
     WHERE NOT EXISTS (SELECT 1 FROM egrad.admin_case c WHERE c.user_id = u.id)`,
  );
  for (const user of users) {
    await client.query(
      `INSERT INTO egrad.admin_case (user_id, title, authority, status, step, submitted_at) VALUES
         ($1, 'Удостоверение за адресна регистрация', $2, 'processing', 2, current_date - 10),
         ($1, 'Заявление за разрешение за ремонт', 'Отдел „Строителство“', 'decided', 3, current_date - 24)`,
      [user.id, `Община ${user.city}`],
    );
    await client.query(
      `INSERT INTO egrad.report (user_id, category, place, description, status) VALUES
         ($1, 'осветление', 'ул. „Тиха“ 12', 'Не свети улична лампа до входа.', 'нов')`,
      [user.id],
    );
  }
}

async function main() {
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    for (const topic of TOPICS) {
      await client.query(
        'INSERT INTO egrad.topic (code, label, position) VALUES ($1, $2, $3) ON CONFLICT (code) DO NOTHING',
        [topic.code, topic.label, TOPICS.indexOf(topic)],
      );
    }
    await client.query(
      'INSERT INTO egrad.subscription (user_id, topic_code) SELECT u.id, t.code FROM egrad.users u CROSS JOIN egrad.topic t WHERE TRUE ON CONFLICT DO NOTHING',
    );

    const { rows: cities } = await client.query('SELECT id, name FROM egrad.city ORDER BY name');
    if (cities.length === 0) throw new Error('Няма градове. Първо изпълнете npm run db:import-transit.');
    for (const city of cities) await seedCity(client, city);

    await seedPolls(client);
    await seedCitizenRecords(client);

    await client.query('COMMIT');
    console.log(`Примерните данни са записани за ${cities.length} града.`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

main()
  .catch((err) => {
    console.error('Засяването не успя:', err.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
