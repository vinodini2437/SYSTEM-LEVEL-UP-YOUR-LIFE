import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWeeklyReportMetrics,
  generateWeeklyAdviceWithClient,
} from '../src/services/weeklyReportCore.js';

test('aggregates 7-day quests, XP, stat changes, and streak in user timezone', () => {
  const now = new Date('2026-12-29T12:00:00.000Z');
  const user = {
    level: 4,
    timezone: 'UTC',
    stats: { coding: 10, knowledge: 4, fitness: 2, discipline: 5 },
    streak: {
      current: 5,
      longest: 8,
      lastCompletedDate: now,
      lastCompletedDayKey: '2026-12-29',
    },
  };

  const recentLogs = [
    {
      amount: 70,
      questType: 'main',
      questStat: 'coding',
      createdAt: new Date('2026-12-29T10:00:00.000Z'),
    },
    {
      amount: 15,
      questType: 'daily',
      questStat: 'discipline',
      createdAt: new Date('2026-12-24T10:00:00.000Z'),
    },
    {
      amount: 50,
      questType: 'focus',
      questStat: null,
      createdAt: new Date('2026-12-28T10:00:00.000Z'),
    },
    // Outside 7-day window (Dec 22 is 8 days ago relative to Dec 23..29)
    {
      amount: 300,
      questType: 'boss',
      questStat: 'coding',
      createdAt: new Date('2026-12-22T10:00:00.000Z'),
    },
  ];

  const metrics = buildWeeklyReportMetrics({ user, recentLogs, now });
  assert.equal(metrics.periodStartDayKey, '2026-12-23');
  assert.equal(metrics.periodEndDayKey, '2026-12-29');
  assert.equal(metrics.questsCompleted, 2);
  assert.equal(metrics.focusSessionsCompleted, 1);
  assert.equal(metrics.xpEarned, 135);
  assert.deepEqual(metrics.statChanges, {
    coding: 1,
    knowledge: 0,
    fitness: 0,
    discipline: 1,
  });
  assert.equal(metrics.streak.current, 5);
});

test('weekly report returns advice when Gemini succeeds and falls back gracefully when AI fails or times out', async () => {
  const metrics = {
    questsCompleted: 3,
    focusSessionsCompleted: 1,
    xpEarned: 120,
    statChanges: { coding: 2, knowledge: 1, fitness: 0, discipline: 0 },
    streak: { current: 3 },
  };

  const okClient = {
    models: {
      async generateContent() {
        return { text: 'Great momentum this week. Try adding one fitness daily quest.' };
      },
    },
  };
  const okResult = await generateWeeklyAdviceWithClient({
    aiClient: okClient,
    model: 'gemini-3.5-flash-lite',
    metrics,
    level: 3,
  });
  assert.equal(okResult.adviceStatus, 'ready');
  assert.match(okResult.advice, /Great momentum/);

  const failingClient = {
    models: {
      async generateContent() {
        throw new Error('API unreachable');
      },
    },
  };
  const failResult = await generateWeeklyAdviceWithClient({
    aiClient: failingClient,
    model: 'gemini-3.5-flash-lite',
    metrics,
    level: 3,
  });
  assert.deepEqual(failResult, { advice: null, adviceStatus: 'unavailable' });

  const slowClient = {
    models: {
      generateContent() {
        return new Promise(() => {});
      },
    },
  };
  const timeoutResult = await generateWeeklyAdviceWithClient({
    aiClient: slowClient,
    model: 'gemini-3.5-flash-lite',
    timeoutMs: 20,
    metrics,
    level: 3,
  });
  assert.deepEqual(timeoutResult, { advice: null, adviceStatus: 'unavailable' });
});
