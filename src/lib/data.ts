// Демо данни. В следващата фаза се заменят с API заявки (виж docs/TECHNICAL_PLAN.md).
// Модел на каталога: категории → услуги.

export type TopicId = 'news' | 'repairs' | 'consult' | 'laws' | 'polls' | 'volunteer';

export type Topic = { id: TopicId; label: string };

export const TOPICS: Topic[] = [
  { id: 'news', label: 'Новини от общината' },
  { id: 'repairs', label: 'Ремонти в квартала' },
  { id: 'consult', label: 'Обществени обсъждания' },
  { id: 'laws', label: 'Промени в законите' },
  { id: 'polls', label: 'Анкети' },
  { id: 'volunteer', label: 'Доброволчество' },
];

export type FeedItem = {
  id: string;
  topic: TopicId;
  title: string;
  summary: string;
  date: string; // ISO
};

export const FEED: FeedItem[] = [
  {
    id: 'f1',
    topic: 'repairs',
    title: 'Ремонт на тротоар по ул. „Ген. Колев“',
    summary: 'Движението на пешеходците е ограничено до 14 дни. Маршрутът за обход е указан на място.',
    date: '2026-12-09',
  },
  {
    id: 'f2',
    topic: 'consult',
    title: 'Обсъждане на проект за парк „Приморски“',
    summary: 'Публично обсъждане на идеите за нови пейки и осветление. Очакваме вашите предложения.',
    date: '2026-12-08',
  },
  {
    id: 'f3',
    topic: 'volunteer',
    title: 'Нова мисия: проверка на улично осветление',
    summary: 'Кратка задача от 1 час в събота сутрин. Подходяща за пешеходци.',
    date: '2026-12-07',
  },
  {
    id: 'f4',
    topic: 'laws',
    title: 'Промяна в Закона за местното самоуправление',
    summary: 'Обобщение на промените, засягащи правото на жителите да предлагат проекти.',
    date: '2026-12-05',
  },
  {
    id: 'f5',
    topic: 'polls',
    title: 'Анкета: приоритети за квартала през 2027 г.',
    summary: 'Отговорете за 2 минути. Резултатите се публикуват в края на месеца.',
    date: '2026-12-04',
  },
  {
    id: 'f6',
    topic: 'news',
    title: 'Работно време на Центъра за административни услуги',
    summary: 'От януари центърът работи и в събота от 9:00 до 12:00 ч.',
    date: '2026-12-03',
  },
];

export type ProjectStatus = 'voting' | 'funded' | 'in_progress' | 'done';

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  voting: 'Гласуване',
  funded: 'Финансиран',
  in_progress: 'В изпълнение',
  done: 'Завършен',
};

export type Project = {
  id: string;
  title: string;
  place: string;
  description: string;
  cost: number;
  funded: number;
  votes: number;
  deadline: string;
  status: ProjectStatus;
  missionIds: string[];
  transport: string[];
};

export const PROJECTS: Project[] = [
  {
    id: 'p1',
    title: 'Нови пейки и алея в парка',
    place: 'Парк „Приморски“',
    description: 'Четири пейки от устойчив материал и осветена алея от входа до детската площадка.',
    cost: 12000,
    funded: 7800,
    votes: 214,
    deadline: '2027-03-31',
    status: 'funded',
    missionIds: ['m1', 'm2'],
    transport: ['Линия 1 — спирка на 200 м', 'Линия 5 — спирка на 350 м'],
  },
  {
    id: 'p2',
    title: 'Площадка за малки деца',
    place: 'Квартал „Север“',
    description: 'Нова ограда и настилка за детската площадка до блок 12.',
    cost: 18500,
    funded: 3200,
    votes: 137,
    deadline: '2027-05-15',
    status: 'voting',
    missionIds: ['m3'],
    transport: ['Линия 3 — спирка на 150 м'],
  },
  {
    id: 'p3',
    title: 'Ремонт на осветление на ул. „Тиха“',
    place: 'Квартал „Център“',
    description: 'Подмяна на 6 осветителни тела и проверка на захранването.',
    cost: 4300,
    funded: 4300,
    votes: 96,
    deadline: '2026-12-20',
    status: 'in_progress',
    missionIds: [],
    transport: ['Линия 2 — спирка на 400 м'],
  },
];

export type Mission = {
  id: string;
  title: string;
  description: string;
  when: 'morning' | 'afternoon' | 'weekend';
  duration: string;
  access: 'walk' | 'bus';
  skills: string[];
  spots: number;
  taken: number;
};

export const WHEN_LABEL: Record<Mission['when'], string> = {
  morning: 'Сутрин',
  afternoon: 'Следобед',
  weekend: 'Уикенд',
};

export const MISSIONS: Mission[] = [
  {
    id: 'm1',
    title: 'Проверка на улица',
    description: 'Снимка и попълване на чеклист: осветление, тротоар, табела. Сигналът се изпраща към проекта.',
    when: 'weekend',
    duration: '1 ч',
    access: 'walk',
    skills: ['Без умения'],
    spots: 4,
    taken: 1,
  },
  {
    id: 'm2',
    title: 'Подготовка на материали за събитие',
    description: 'Плакати, покана и списък с контакти за откриване на обновения парк.',
    when: 'afternoon',
    duration: '2 ч',
    access: 'bus',
    skills: ['Дизайн', 'Комуникация'],
    spots: 3,
    taken: 3,
  },
  {
    id: 'm3',
    title: 'Оценка на детска площадка',
    description: 'Попълване на цена, срок и снимка на обекта. Данните захранват бюджетния модул.',
    when: 'morning',
    duration: '45 мин',
    access: 'walk',
    skills: ['Без умения'],
    spots: 5,
    taken: 2,
  },
];

export type CaseStatus = 'submitted' | 'processing' | 'decided';

export type AdminCase = {
  id: string;
  title: string;
  authority: string;
  submitted: string; // ISO
  status: CaseStatus;
  step: 1 | 2 | 3; // етап: подадено / в обработка / решение
};

export const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  submitted: 'Подадено',
  processing: 'В обработка',
  decided: 'Решено',
};

export const CASES: AdminCase[] = [
  {
    id: 'c1',
    title: 'Удостоверение за адресна регистрация',
    authority: 'Община Добрич',
    submitted: '2026-12-02',
    status: 'processing',
    step: 2,
  },
  {
    id: 'c2',
    title: 'Заявление за разрешение за ремонт',
    authority: 'Отдел „Строителство“',
    submitted: '2026-11-18',
    status: 'decided',
    step: 3,
  },
];

// Имената на иконите се проверяват от типовете на @expo/vector-icons в компонентите.
export type ServiceItem = {
  id: string;
  title: string;
  subtitle?: string;
  icon: string;
  href: string;
  badge?: string;
  missionId?: string;
};

export type ServiceCategory = {
  id: string;
  title: string;
  items: ServiceItem[];
};

export const SERVICES: ServiceCategory[] = [
  {
    id: 'sc1',
    title: 'Моят квартал',
    items: [
      {
        id: 'si1',
        title: 'Квартални проекти',
        subtitle: 'Предложи и следи финансирането',
        icon: 'bulb-outline',
        href: '/projects',
      },
      {
        id: 'si2',
        title: 'Доброволчески мисии',
        subtitle: 'Кратки задачи от банката на Младежкия център',
        icon: 'hand-left-outline',
        href: '/missions',
        badge: '3 мисии',
      },
      {
        id: 'si3',
        title: 'Подай сигнал',
        subtitle: 'Снимка и описание на проблема',
        icon: 'warning-outline',
        href: '/report',
      },
    ],
  },
  {
    id: 'sc2',
    title: 'Гражданско участие',
    items: [
      {
        id: 'si4',
        title: 'Обществени обсъждания',
        subtitle: 'Коментари и предложения по проекти',
        icon: 'chatbubbles-outline',
        href: '/consultations',
      },
      {
        id: 'si5',
        title: 'Анкети',
        subtitle: 'Кратки въпроси с въздействие',
        icon: 'checkbox-outline',
        href: '/polls',
      },
    ],
  },
  {
    id: 'sc3',
    title: 'Градът',
    items: [
      {
        id: 'si6',
        title: 'Транспортна схема',
        subtitle: 'Спирки и линии в Добрич',
        icon: 'bus-outline',
        href: '/transport',
      },
      {
        id: 'si7',
        title: 'Моите производства',
        subtitle: 'Статус на заявленията',
        icon: 'folder-open-outline',
        href: '/docs',
      },
    ],
  },
];

// --- Сигнали („Подай сигнал“) ---

export type Report = {
  id: string;
  title: string;
  category: 'осветление' | 'тротоар' | 'табела' | 'друго';
  status: 'нов' | 'приет' | 'поправен';
  date: string;
  place: string;
};

export const REPORTS: Report[] = [
  { id: 'r1', title: 'Не свети улична лампа', category: 'осветление', status: 'нов', date: '2026-12-09', place: 'ул. „Тиха“ 12' },
  { id: 'r2', title: 'Счупена тротоарна плочка', category: 'тротоар', status: 'приет', date: '2026-12-05', place: 'бул. „Трети март“ 4' },
  { id: 'r3', title: 'Липсва табела', category: 'табела', status: 'поправен', date: '2026-11-28', place: 'ул. „Ген. Колев“ 3' },
];

// --- Обществени обсъждания ---

export type Consultation = {
  id: string;
  title: string;
  summary: string;
  deadline: string;
  comments: number;
  projectId?: string;
};

export const CONSULTATIONS: Consultation[] = [
  {
    id: 'cs1',
    title: 'Обсъждане на проект за парк „Приморски“',
    summary: 'Публично обсъждане на идеите за нови пейки и осветление.',
    deadline: '2026-12-20',
    comments: 48,
    projectId: 'p1',
  },
  {
    id: 'cs2',
    title: 'Нова детска площадка в кв. „Север“',
    summary: 'Предложения за настилка, ограда и съоръжения.',
    deadline: '2027-01-15',
    comments: 23,
    projectId: 'p2',
  },
];

// --- Анкети ---

export type Poll = {
  id: string;
  title: string;
  question: string;
  options: string[];
  endsAt: string;
  voted?: number;
};

export const POLLS: Poll[] = [
  {
    id: 'pl1',
    title: 'Приоритети за квартала през 2027 г.',
    question: 'Кое е най-важното за вашия квартал?',
    options: ['Осветление', 'Тротоари', 'Зеленина', 'Детски площадки'],
    endsAt: '2026-12-31',
    voted: 312,
  },
  {
    id: 'pl2',
    title: 'Работно време на Центъра за административни услуги',
    question: 'Кога ви е най-удобно да посетите центъра?',
    options: ['Събота сутрин', 'Събота следобед', 'Не работя в събота'],
    endsAt: '2026-12-15',
    voted: 149,
  },
];

// Големите градове в България (избор при регистрация).
export const CITIES = ['София', 'Пловдив', 'Варна', 'Бургас', 'Стара Загора', 'Плевен', 'Сливен', 'Добрич', 'Благоевград', 'Хасково', 'Ямбол', 'Асеновград', 'Казанлък', 'Самоков'];
