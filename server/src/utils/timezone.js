const MS_PER_DAY = 86_400_000;

const WEEKDAY_MAP = Object.freeze({
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
});

export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== 'string' || !timeZone.trim()) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timeZone.trim() });
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimeZone(timeZone, fallback = 'UTC') {
  if (isValidTimeZone(timeZone)) {
    return timeZone.trim();
  }
  return fallback;
}

/**
 * Returns YYYY-MM-DD in the given IANA timezone.
 */
export function getDateKeyInTimeZone(date = new Date(), timeZone = 'UTC') {
  const safeDate = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(safeDate.getTime())) {
    throw new Error('Invalid date');
  }
  const safeTz = normalizeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(safeDate);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

/**
 * Returns day-of-week index (0 = Sunday .. 6 = Saturday) in the given IANA timezone.
 */
export function getDayOfWeekInTimeZone(date = new Date(), timeZone = 'UTC') {
  const safeDate = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(safeDate.getTime())) {
    throw new Error('Invalid date');
  }
  const safeTz = normalizeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    weekday: 'short',
  }).formatToParts(safeDate);
  const shortDay = parts.find((p) => p.type === 'weekday')?.value;
  return WEEKDAY_MAP[shortDay] ?? 0;
}

export function parseDateKeyUtcMs(dateKey) {
  if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return null;
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDaysToDateKey(dateKey, deltaDays) {
  const ms = parseDateKeyUtcMs(dateKey);
  if (ms === null) {
    throw new Error(`Invalid dateKey: ${dateKey}`);
  }
  const d = new Date(ms + deltaDays * MS_PER_DAY);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function diffDateKeys(laterKey, earlierKey) {
  const laterMs = parseDateKeyUtcMs(laterKey);
  const earlierMs = parseDateKeyUtcMs(earlierKey);
  if (laterMs === null || earlierMs === null) {
    return null;
  }
  return Math.round((laterMs - earlierMs) / MS_PER_DAY);
}

export function getDayOfWeekFromDateKey(dateKey) {
  const ms = parseDateKeyUtcMs(dateKey);
  if (ms === null) return null;
  return new Date(ms).getUTCDay();
}

/**
 * Returns the Monday YYYY-MM-DD key representing the calendar week in `timeZone`.
 */
export function getWeekKeyInTimeZone(date = new Date(), timeZone = 'UTC') {
  const dateKey = getDateKeyInTimeZone(date, timeZone);
  const dow = getDayOfWeekFromDateKey(dateKey);
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  return addDaysToDateKey(dateKey, mondayOffset);
}
