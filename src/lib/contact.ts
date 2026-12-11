// Проверка на контакт за регистрация: имейл или телефон.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?\d{8,15}$/;

// Нормализира контакта: имейлът е с малки букви, телефонът без интервали и разделители.
export function normalizeContact(value: string) {
  const trimmed = value.trim();
  if (trimmed.includes('@')) return trimmed.toLowerCase();
  return trimmed.replace(/[\s()-]/g, '');
}

export function isValidContact(value: string) {
  const v = normalizeContact(value);
  return EMAIL_RE.test(v) || PHONE_RE.test(v);
}
