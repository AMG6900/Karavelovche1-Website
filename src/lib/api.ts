// Клиент към API-то (server/index.js). Адресът се задава с EXPO_PUBLIC_API_URL.
import { Platform } from 'react-native';
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'web' ? '' : 'https://e-grad.site');
let csrfToken: string | null = null;
let onSessionExpired: (() => void) | null = null;
export function watchSessionExpiry(handler: (() => void) | null) { onSessionExpired = handler; }
export function clearCsrf() { csrfToken = null; }
export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export type ApiUser = {
  id: number;
  contact: string;
  firstName: string;
  lastName: string;
  city: string;
  neighborhoodId: number | null;
};

export type Neighborhood = { id: number; name: string };

export type ProposalRules = { minCostEur: number; maxCostEur: number; categories: string[] };

export type ProposalStatus = 'signatures' | 'review' | 'voting' | 'approved' | 'rejected';

export const PROPOSAL_STATUS_LABEL: Record<ProposalStatus, string> = {
  signatures: 'Събиране на подписи',
  review: 'Проверка от общината',
  voting: 'Гласуване',
  approved: 'Одобрен',
  rejected: 'Отхвърлен',
};

export type Proposal = {
  id: number;
  title: string;
  place: string;
  category: string;
  categoryOther: string | null;
  cost: number;
  signatures: number;
  threshold: number;
  signed: boolean;
  decisionNote: string | null;
  status: ProposalStatus;
  createdAt: string;
};

async function request<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json', 'X-Egrad-Request': '1',
    'X-Egrad-Client': Platform.OS === 'web' ? 'web' : 'native',
  };
  if (token && Platform.OS !== 'web') headers.Authorization = `Bearer ${token}`;
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers, credentials: Platform.OS === 'web' ? 'include' : 'omit' });
  } catch {
    throw new Error('Няма връзка със сървъра. Проверете дали API-то работи (npm run dev).');
  }

  const data = (await response.json().catch(() => ({}))) as T & { error?: string; csrfToken?: string };
  if (!response.ok) {
    if (response.status === 401 && !['/api/login', '/api/register', '/api/password'].includes(path)) {
      clearCsrf();
      onSessionExpired?.();
    }
    throw new ApiError(data.error ?? 'Грешка при заявката.', response.status);
  }
  if (data.csrfToken) csrfToken = data.csrfToken;
  return data;
}

// Състоянието на профила от сървъра: избраните теми и ID-та на мисиите, в които е записан.
export type AccountPayload = { topics: string[]; missionIds: number[]; neighborhood: string | null };

// Контактите на профила: по един имейл и един телефон; null, ако липсва.
export type Contacts = { email: string | null; phone: string | null };

export type AuthPayload = { token?: string; user: ApiUser; csrfToken: string; contacts: Contacts } & AccountPayload;
export function login(input: { contact: string; password: string; remember: boolean }) {
  return request<AuthPayload>('/api/login', { method: 'POST', body: JSON.stringify(input) });
}

export function fetchNeighborhoods(cityId: string) {
  return request<{ neighborhoods: Neighborhood[] }>(`/api/cities/${encodeURIComponent(cityId)}/neighborhoods`);
}
// Забравена парола и промяна на имейл се извършват от администратор; заявката се записва на сървъра.
export type AccountRequest =
  | { kind: 'password'; reason: string; hint: string }
  | { kind: 'email'; reason: string; requestedEmail: string };

export function requestAccountChange(token: string | null, input: AccountRequest) {
  return request<{ ok: boolean }>('/api/account-requests', { method: 'POST', body: JSON.stringify(input) }, token);
}
export function register(input: {
  contact: string; password: string; firstName: string; lastName: string; city: string; neighborhoodId: number; remember: boolean;
}) {
  return request<AuthPayload>('/api/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function fetchMe(token?: string | null) {
  return request<AuthPayload>('/api/me', {}, token);
}

export function logout(token: string) {
  return request<{ ok: boolean }>('/api/logout', { method: 'POST' }, token);
}

// Общи заявки към гражданските маршрути (server/civic.js). Токенът е задължителен за маршрутите, които го изискват.
export function apiGet<T>(path: string, token?: string | null) {
  return request<T>(path, {}, token);
}

export function apiSend<T>(path: string, method: 'POST' | 'PUT' | 'DELETE', token: string | null, body?: unknown) {
  return request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) }, token);
}
