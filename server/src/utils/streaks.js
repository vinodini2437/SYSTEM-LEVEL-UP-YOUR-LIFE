import {
  addDaysToDateKey,
  diffDateKeys,
  getDateKeyInTimeZone,
  getDayOfWeekFromDateKey,
  getDayOfWeekInTimeZone,
  normalizeTimeZone,
} from './timezone.js';

const MS_PER_DAY = 86_400_000;
const REST_DAY_CHANGE_COOLDOWN_MS = 7 * MS_PER_DAY;

function resolveLastDayKey(streakObj, timeZone) {
  if (streakObj?.lastCompletedDayKey) {
    return streakObj.lastCompletedDayKey;
  }
  if (streakObj?.lastCompletedDate) {
    return getDateKeyInTimeZone(streakObj.lastCompletedDate, timeZone);
  }
  return null;
}

function allMissedDaysAreRestDays(lastDayKey, todayKey, restDay) {
  if (restDay === null || restDay === undefined) {
    return false;
  }
  const diff = diffDateKeys(todayKey, lastDayKey);
  if (diff === null || diff <= 1) {
    return true;
  }
  for (let offset = 1; offset < diff; offset += 1) {
    const missedKey = addDaysToDateKey(lastDayKey, offset);
    if (getDayOfWeekFromDateKey(missedKey) !== restDay) {
      return false;
    }
  }
  return true;
}

export function canChangeRestDay(streakObj, now = new Date()) {
  if (!streakObj?.restDayUpdatedAt) return true;
  const lastChange = new Date(streakObj.restDayUpdatedAt).getTime();
  if (Number.isNaN(lastChange)) return true;
  return now.getTime() - lastChange >= REST_DAY_CHANGE_COOLDOWN_MS;
}

/**
 * Updates streak only when a daily (or recovery) quest is completed in `timeZone`.
 */
export function computeUpdatedStreak(
  streakObj,
  completedAt = new Date(),
  { timeZone = 'UTC', isRecovery = false } = {}
) {
  const safeTz = normalizeTimeZone(timeZone);
  const completionDate =
    completedAt instanceof Date ? completedAt : new Date(completedAt);
  if (Number.isNaN(completionDate.getTime())) {
    throw new Error('Invalid completion date for streak calculation');
  }

  const todayKey = getDateKeyInTimeZone(completionDate, safeTz);
  const prevCurrent = Number.isInteger(streakObj?.current) ? streakObj.current : 0;
  const prevLongest = Number.isInteger(streakObj?.longest) ? streakObj.longest : 0;
  const restDay =
    Number.isInteger(streakObj?.restDay) && streakObj.restDay >= 0 && streakObj.restDay <= 6
      ? streakObj.restDay
      : null;
  const lastDayKey = resolveLastDayKey(streakObj, safeTz);

  let nextCurrent = 1;
  if (lastDayKey !== null) {
    const diff = diffDateKeys(todayKey, lastDayKey);
    if (diff !== null && diff <= 0) {
      nextCurrent = Math.max(prevCurrent, 1);
    } else if (diff === 1 || allMissedDaysAreRestDays(lastDayKey, todayKey, restDay)) {
      nextCurrent = prevCurrent + 1;
    } else if (isRecovery && prevCurrent > 0) {
      nextCurrent = prevCurrent + 1;
    } else {
      nextCurrent = 1;
    }
  }

  return {
    current: nextCurrent,
    longest: Math.max(prevLongest, nextCurrent),
    lastCompletedDate: completionDate,
    lastCompletedDayKey: todayKey,
    restDay,
    restDayUpdatedAt: streakObj?.restDayUpdatedAt ?? null,
  };
}

/**
 * Evaluates effective streak status for display in the user's timezone without removing XP.
 */
export function getEffectiveStreak(streakObj, now = new Date(), timeZone = 'UTC') {
  const safeTz = normalizeTimeZone(timeZone);
  const todayKey = getDateKeyInTimeZone(now, safeTz);
  const longest = Number.isInteger(streakObj?.longest) ? streakObj.longest : 0;
  const storedCurrent = Number.isInteger(streakObj?.current) ? streakObj.current : 0;
  const restDay =
    Number.isInteger(streakObj?.restDay) && streakObj.restDay >= 0 && streakObj.restDay <= 6
      ? streakObj.restDay
      : null;
  const restDayCanChange = canChangeRestDay(streakObj, now);
  const isRestDayToday = restDay !== null && getDayOfWeekInTimeZone(now, safeTz) === restDay;
  const lastCompletedDate = streakObj?.lastCompletedDate ?? null;
  const lastDayKey = resolveLastDayKey(streakObj, safeTz);

  if (!lastDayKey || storedCurrent <= 0) {
    return {
      current: 0,
      longest,
      lastCompletedDate,
      lastCompletedDayKey: lastDayKey,
      restDay,
      restDayCanChange,
      isRestDayToday,
      completedToday: false,
      atRisk: false,
      recoveryAvailable: false,
      recoverableStreak: 0,
    };
  }

  const diff = diffDateKeys(todayKey, lastDayKey);
  if (diff !== null && diff <= 0) {
    return {
      current: storedCurrent,
      longest,
      lastCompletedDate,
      lastCompletedDayKey: lastDayKey,
      restDay,
      restDayCanChange,
      isRestDayToday,
      completedToday: true,
      atRisk: false,
      recoveryAvailable: false,
      recoverableStreak: 0,
    };
  }

  if (diff === 1 || allMissedDaysAreRestDays(lastDayKey, todayKey, restDay)) {
    return {
      current: storedCurrent,
      longest,
      lastCompletedDate,
      lastCompletedDayKey: lastDayKey,
      restDay,
      restDayCanChange,
      isRestDayToday,
      completedToday: false,
      atRisk: !isRestDayToday,
      recoveryAvailable: false,
      recoverableStreak: 0,
    };
  }

  return {
    current: 0,
    longest,
    lastCompletedDate,
    lastCompletedDayKey: lastDayKey,
    restDay,
    restDayCanChange,
    isRestDayToday,
    completedToday: false,
    atRisk: false,
    recoveryAvailable: true,
    recoverableStreak: storedCurrent,
  };
}
