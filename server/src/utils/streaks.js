const MS_PER_DAY = 86_400_000;

/**
 * Converts a Date or ISO string to UTC midnight epoch milliseconds.
 */
export function toUtcDayTimestamp(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/**
 * Computes updated streak metadata when a quest is completed at `completedAt`.
 */
export function computeUpdatedStreak(streakObj, completedAt = new Date()) {
  const completionDate =
    completedAt instanceof Date ? completedAt : new Date(completedAt);
  const completedDay = toUtcDayTimestamp(completionDate);
  if (completedDay === null) {
    throw new Error('Invalid completion date for streak calculation');
  }

  const prevCurrent = Number.isInteger(streakObj?.current) ? streakObj.current : 0;
  const prevLongest = Number.isInteger(streakObj?.longest) ? streakObj.longest : 0;
  const prevDay = toUtcDayTimestamp(streakObj?.lastCompletedDate);

  let nextCurrent = 1;
  if (prevDay !== null) {
    const diffDays = Math.round((completedDay - prevDay) / MS_PER_DAY);
    if (diffDays <= 0) {
      nextCurrent = Math.max(prevCurrent, 1);
    } else if (diffDays === 1) {
      nextCurrent = prevCurrent + 1;
    } else {
      nextCurrent = 1;
    }
  }

  return {
    current: nextCurrent,
    longest: Math.max(prevLongest, nextCurrent),
    lastCompletedDate: completionDate,
  };
}

/**
 * Returns effective streak status for display, resetting stale streaks (>1 day gap) to 0.
 */
export function getEffectiveStreak(streakObj, now = new Date()) {
  const longest = Number.isInteger(streakObj?.longest) ? streakObj.longest : 0;
  const storedCurrent = Number.isInteger(streakObj?.current) ? streakObj.current : 0;
  const lastCompletedDate = streakObj?.lastCompletedDate ?? null;

  const today = toUtcDayTimestamp(now);
  const lastDay = toUtcDayTimestamp(lastCompletedDate);

  if (today === null || lastDay === null || storedCurrent <= 0) {
    return {
      current: 0,
      longest,
      lastCompletedDate,
      completedToday: false,
      atRisk: false,
    };
  }

  const diffDays = Math.round((today - lastDay) / MS_PER_DAY);
  if (diffDays <= 0) {
    return {
      current: storedCurrent,
      longest,
      lastCompletedDate,
      completedToday: true,
      atRisk: false,
    };
  }
  if (diffDays === 1) {
    return {
      current: storedCurrent,
      longest,
      lastCompletedDate,
      completedToday: false,
      atRisk: true,
    };
  }

  return {
    current: 0,
    longest,
    lastCompletedDate,
    completedToday: false,
    atRisk: false,
  };
}
