// Клиент към API-то (server/index.js). Адресът се задава с EXPO_PUBLIC_API_URL.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001';

export type ApiUser = {
  id: number;
  contact: string;
  firstName: string;
  lastName: string;
  city: string;
};

async function request<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new Error('Няма връзка със сървъра. Проверете дали API-то работи (npm run dev).');
  }

  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? 'Грешка при заявката.');
  return data;
}

export function register(input: { contact: string; firstName: string; lastName: string; city: string }) {
  return request<{ token: string; user: ApiUser }>('/api/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function fetchMe(token: string) {
  return request<{ user: ApiUser }>('/api/me', {}, token);
}

export function logout(token: string) {
  return request<{ ok: boolean }>('/api/logout', { method: 'POST' }, token);
}
