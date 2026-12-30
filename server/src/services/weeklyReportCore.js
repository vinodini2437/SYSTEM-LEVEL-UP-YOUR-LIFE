import { getEffectiveStreak } from '../utils/streaks.js';
import {
  addDaysToDateKey,
  getDateKeyInTimeZone,
  normalizeTimeZone,
} from '../utils/timezone.js';

const WEEKLY_ADVICE_TIMEOUT_MS = 8_000;

/**
 * Aggregates the user's past 7 days of quests, XP, stat changes, and streak in their timezone.
 */
export function buildWeeklyReportMetrics({ user, recentLogs = [], now = new Date() }) {
  const timeZone = normalizeTimeZone(user?.timezone);
  const currentDate = now instanceof Date ? now : new Date(now);
  const periodEndDayKey = getDateKeyInTimeZone(currentDate, timeZone);
  const periodStartDayKey = addDaysToDateKey(periodEndDayKey, -6);

  let questsCompleted = 0;
  let focusSessionsCompleted = 0;
  let xpEarned = 0;
  const statChanges = {
    coding: 0,
    knowledge: 0,
    fitness: 0,
    discipline: 0,
  };

  for (const log of recentLogs) {
    const logDayKey = getDateKeyInTimeZone(log.createdAt || currentDate, timeZone);
    if (logDayKey < periodStartDayKey || logDayKey > periodEndDayKey) {
      continue;
    }

    xpEarned += Number(log.amount) || 0;
    const populatedQuest =
      log.questId && typeof log.questId === 'object' && '_id' in log.questId
        ? log.questId
        : null;
    const questType = populatedQuest?.type ?? log.questType ?? 'main';
    const questStat = populatedQuest?.stat ?? log.questStat ?? null;

    if (questType === 'focus') {
      focusSessionsCompleted += 1;
    } else {
      questsCompleted += 1;
      if (questStat && Object.hasOwn(statChanges, questStat)) {
        statChanges[questStat] += 1;
      }
    }
  }

  const streak = getEffectiveStreak(user?.streak, currentDate, timeZone);

  return {
    periodStartDayKey,
    periodEndDayKey,
    timezone: timeZone,
    questsCompleted,
    focusSessionsCompleted,
    xpEarned,
    statChanges,
    currentStats: {
      coding: user?.stats?.coding ?? 0,
      knowledge: user?.stats?.knowledge ?? 0,
      fitness: user?.stats?.fitness ?? 0,
      discipline: user?.stats?.discipline ?? 0,
    },
    streak: {
      current: streak.current,
      longest: streak.longest,
      completedToday: streak.completedToday,
    },
  };
}

/**
 * Generates short coaching advice from Gemini; always returns null advice cleanly on failure/timeout.
 */
export async function generateWeeklyAdviceWithClient({
  aiClient,
  model,
  timeoutMs = WEEKLY_ADVICE_TIMEOUT_MS,
  metrics,
  level = 1,
}) {
  if (!aiClient) {
    return { advice: null, adviceStatus: 'unavailable' };
  }

  const prompt = [
    'You are the System mentor for an anime-style personal progress tracker.',
    'Give 2 short, encouraging, practical sentences of advice for next week based on this 7-day summary.',
    `Level: ${level}`,
    `Quests Completed: ${metrics.questsCompleted}`,
    `Focus Sessions: ${metrics.focusSessionsCompleted}`,
    `XP Earned: ${metrics.xpEarned}`,
    `Current Streak: ${metrics.streak.current} days`,
    `Stat Gains: Coding +${metrics.statChanges.coding}, Knowledge +${metrics.statChanges.knowledge}, Fitness +${metrics.statChanges.fitness}, Discipline +${metrics.statChanges.discipline}`,
  ].join('\n');

  const controller = new AbortController();
  let timeoutId;

  try {
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(new Error('Weekly advice timeout'));
      }, timeoutMs);
    });

    const response = await Promise.race([
      aiClient.models.generateContent({
        model,
        contents: prompt,
        config: { abortSignal: controller.signal },
      }),
      timeoutPromise,
    ]);

    const rawText =
      typeof response?.text === 'function' ? response.text() : response?.text;
    const trimmed = typeof rawText === 'string' ? rawText.trim().slice(0, 600) : '';
    if (!trimmed) {
      return { advice: null, adviceStatus: 'unavailable' };
    }
    return { advice: trimmed, adviceStatus: 'ready' };
  } catch {
    return { advice: null, adviceStatus: 'unavailable' };
  } finally {
    clearTimeout(timeoutId);
  }
}
