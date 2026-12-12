// Типове и етикети за данните от API-то (server/civic.js). Самите данни идват от базата egrad.

import type { TransportType } from './transit';

export type TopicId = string;

export type Topic = { id: TopicId; label: string };

export type FeedItem = {
  id: number;
  topic: TopicId;
  title: string;
  summary: string;
  date: string; // ISO
  unread: boolean;
};

export type ProjectStatus = 'voting' | 'funded' | 'in_progress' | 'done';

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  voting: 'Гласуване',
  funded: 'Финансиран',
  in_progress: 'В изпълнение',
  done: 'Завършен',
};

export type Project = {
  id: number;
  title: string;
  place: string;
  description: string;
  cost: number;
  funded: number;
  votes: number;
  voted: boolean;
  votable: boolean;
  deadline: string; // YYYY-MM-DD
  status: ProjectStatus;
};

export type NearbyStop = { id: string; name: string; types: TransportType[]; distanceM: number };

export type ProjectDetail = {
  project: Project;
  missions: Mission[];
  transport: NearbyStop[];
};

export type Mission = {
  id: number;
  projectId: number | null;
  title: string;
  description: string;
  when: 'morning' | 'afternoon' | 'weekend';
  durationMin: number;
  access: 'walk' | 'bus';
  skills: string[];
  spots: number;
  taken: number;
  joined: boolean;
};

export const WHEN_LABEL: Record<Mission['when'], string> = {
  morning: 'Сутрин',
  afternoon: 'Следобед',
  weekend: 'Уикенд',
};

export function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes} мин`;
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours} ч` : `${hours.toFixed(1)} ч`;
}

export type Consultation = {
  id: number;
  title: string;
  summary: string;
  deadline: string;
  comments: number;
  projectId: number | null;
};

export type Poll = {
  id: number;
  title: string;
  question: string;
  endsAt: string;
  open: boolean;
  voted: number;
  myOptionId: number | null;
  options: { id: number; label: string }[];
};

export type CaseStatus = 'submitted' | 'processing' | 'decided';

export type AdminCase = {
  id: number;
  title: string;
  authority: string;
  submitted: string; // YYYY-MM-DD
  status: CaseStatus;
  step: 1 | 2 | 3; // етап: подадено / в обработка / решение
};

export const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  submitted: 'Подадено',
  processing: 'В обработка',
  decided: 'Решено',
};

export type ReportCategory = 'осветление' | 'тротоар' | 'табела' | 'друго';

export type Report = {
  id: number;
  category: ReportCategory;
  place: string;
  description: string;
  status: 'нов' | 'приет' | 'поправен';
  createdAt: string;
};
