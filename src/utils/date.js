export const COMMUNITY_TZ = 'Africa/Casablanca';

export function formatDate(iso, lang = 'fr') {
  if (!iso) return '—';
  const locale = lang === 'ar' ? 'ar-MA' : lang === 'en' ? 'en-GB' : 'fr-FR';
  return new Intl.DateTimeFormat(locale, {
    timeZone: COMMUNITY_TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

export function formatDateTime(iso, lang = 'fr') {
  if (!iso) return '—';
  const locale = lang === 'ar' ? 'ar-MA' : lang === 'en' ? 'en-GB' : 'fr-FR';
  return new Intl.DateTimeFormat(locale, {
    timeZone: COMMUNITY_TZ,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatTime(iso, lang = 'fr') {
  if (!iso) return '—';
  const locale = lang === 'ar' ? 'ar-MA' : lang === 'en' ? 'en-GB' : 'fr-FR';
  return new Intl.DateTimeFormat(locale, {
    timeZone: COMMUNITY_TZ,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

/**
 * Returns YYYY-MM-DD in Africa/Casablanca timezone.
 */
export function toCommunityDayKey(dateInput = new Date()) {
  const d = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: COMMUNITY_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function toDatetimeLocalValue(iso) {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function isOverdue(task, nowMs = Date.now()) {
  if (!task || task.status === 'done' || !task.due_at) return false;
  return Date.parse(task.due_at) < nowMs;
}

export function isDueToday(task, now = new Date()) {
  if (!task?.due_at) return false;
  return toCommunityDayKey(task.due_at) === toCommunityDayKey(now);
}

export function daysUntil(iso, nowMs = Date.now()) {
  if (!iso) return null;
  const diff = Date.parse(iso) - nowMs;
  return Math.ceil(diff / 86400000);
}
