import assert from 'node:assert/strict';
import test from 'node:test';
import { executeAtomicQuestCompletion } from '../src/services/completeQuestCore.js';
import {
  canChangeRestDay,
  computeUpdatedStreak,
  getEffectiveStreak,
} from '../src/utils/streaks.js';
import {
  getDateKeyInTimeZone,
  getWeekKeyInTimeZone,
} from '../src/utils/timezone.js';

function createDailyHarness(timeZone = 'Asia/Kolkata') {
  const quests = [
    {
      _id: 'daily-1',
      userId: 'u1',
      title: 'Solve 1 JS problem',
      type: 'daily',
      difficulty: 'E',
      stat: 'coding',
      xpReward: 15,
      status: 'pending',
      lastCompletedDayKey: null,
      isRecovery: false,
      completedAt: null,
    },
    {
      _id: 'main-1',
      userId: 'u1',
      title: 'Read Node docs',
      type: 'main',
      difficulty: 'D',
      stat: 'knowledge',
      xpReward: 25,
      status: 'pending',
      lastCompletedDayKey: null,
      isRecovery: false,
      completedAt: null,
    },
  ];
  const users = [
    {
      _id: 'u1',
      level: 1,
      xp: 0,
      rank: 'E',
      timezone: timeZone,
      stats: { coding: 0, knowledge: 0, fitness: 0, discipline: 0 },
      streak: {
        current: 0,
        longest: 0,
        lastCompletedDate: null,
        lastCompletedDayKey: null,
        restDay: 0, // Sunday
        restDayUpdatedAt: null,
      },
      bossesDefeated: 0,
    },
  ];
  const xpLogs = [];

  const startSession = () => ({
    async withTransaction(fn) {
      await fn();
    },
    async endSession() {},
  });

  const QuestModel = {
    findOne(filter) {
      const target = quests.find(
        (q) => q._id === filter._id && q.userId === filter.userId
      );
      return {
        session: async () => target || null,
        select() {
          return { session: async () => target || null };
        },
      };
    },
    async findOneAndUpdate(filter, update) {
      const target = quests.find((q) => {
        if (q._id !== filter._id || q.userId !== filter.userId) return false;
        if (filter.status !== undefined && q.status !== filter.status) return false;
        if (
          filter.lastCompletedDayKey?.$ne !== undefined &&
          q.lastCompletedDayKey === filter.lastCompletedDayKey.$ne
        ) {
          return false;
        }
        return true;
      });
      if (!target) return null;
      Object.assign(target, update.$set);
      return target;
    },
  };

  const XpLogModel = {
    async create(docs) {
      for (const doc of docs) {
        const dup = xpLogs.some(
          (l) =>
            l.userId === doc.userId &&
            l.questId === doc.questId &&
            l.rewardDayKey === doc.rewardDayKey
        );
        if (dup) {
          const err = new Error('Duplicate');
          err.code = 11000;
          throw err;
        }
        xpLogs.push({ _id: `log-${xpLogs.length + 1}`, ...doc });
      }
      return docs.map((d, i) => ({ _id: `log-${i + 1}`, ...d }));
    },
  };

  const UserModel = {
    findById(id) {
      return {
        async session() {
          const found = users.find((u) => u._id === id);
          if (!found) return null;
          return {
            ...found,
            async save() {
              Object.assign(found, {
                level: this.level,
                xp: this.xp,
                rank: this.rank,
                stats: this.stats,
                streak: this.streak,
                bossesDefeated: this.bossesDefeated,
              });
              return found;
            },
          };
        },
      };
    },
  };

  return {
    deps: { startSession, QuestModel, XpLogModel, UserModel },
    quests,
    users,
    xpLogs,
  };
}

test('timezone dateKey and weekKey reflect user timezone boundaries', () => {
  const instant = new Date('2026-12-29T20:00:00.000Z');
  assert.equal(getDateKeyInTimeZone(instant, 'UTC'), '2026-12-29');
  assert.equal(getDateKeyInTimeZone(instant, 'Asia/Kolkata'), '2026-12-30');
  assert.equal(getWeekKeyInTimeZone(instant, 'UTC'), '2026-12-28');
});

test('daily quest repeats in user timezone with one reward per day, while main quest stays single-reward', async () => {
  const harness = createDailyHarness('Asia/Kolkata');

  // 2026-12-29T20:00:00Z is 2026-12-30 01:30 IST
  const istDec30 = new Date('2026-12-29T20:00:00.000Z');
  const istDec31 = new Date('2026-12-30T20:00:00.000Z');

  // Main quest completes but does NOT advance daily streak
  await executeAtomicQuestCompletion(harness.deps, {
    questId: 'main-1',
    userId: 'u1',
    now: istDec30,
  });
  assert.equal(harness.users[0].xp, 25);
  assert.equal(harness.users[0].streak.current, 0);

  // Daily quest first completion on Dec 30 IST
  await executeAtomicQuestCompletion(harness.deps, {
    questId: 'daily-1',
    userId: 'u1',
    now: istDec30,
  });
  assert.equal(harness.users[0].xp, 40);
  assert.equal(harness.users[0].streak.current, 1);

  // Second completion on same IST day blocked
  await assert.rejects(
    () =>
      executeAtomicQuestCompletion(harness.deps, {
        questId: 'daily-1',
        userId: 'u1',
        now: istDec30,
      }),
    { statusCode: 409, message: 'Daily quest already completed today' }
  );

  // Next IST day: same daily quest pays again and advances streak to 2
  await executeAtomicQuestCompletion(harness.deps, {
    questId: 'daily-1',
    userId: 'u1',
    now: istDec31,
  });
  assert.equal(harness.users[0].xp, 55);
  assert.equal(harness.users[0].streak.current, 2);
  assert.equal(harness.xpLogs.length, 3);
});

test('weekly rest day protects streak across missed rest day, and break offers recovery without losing XP', () => {
  // Saturday 2026-12-26 completed, Sunday (restDay=0) skipped, Monday 2026-12-28 evaluated
  const saturdayStreak = {
    current: 6,
    longest: 6,
    lastCompletedDate: new Date('2026-12-26T12:00:00.000Z'),
    lastCompletedDayKey: '2026-12-26',
    restDay: 0, // Sunday
    restDayUpdatedAt: new Date('2026-12-20T12:00:00.000Z'),
  };

  const mondayStatus = getEffectiveStreak(
    saturdayStreak,
    new Date('2026-12-28T10:00:00.000Z'),
    'UTC'
  );
  assert.equal(mondayStatus.current, 6);
  assert.equal(mondayStatus.recoveryAvailable, false);

  const mondayUpdate = computeUpdatedStreak(
    saturdayStreak,
    new Date('2026-12-28T10:00:00.000Z'),
    { timeZone: 'UTC' }
  );
  assert.equal(mondayUpdate.current, 7);

  // Skip Monday as well -> Tuesday detects break and offers recovery
  const tuesdayStatus = getEffectiveStreak(
    saturdayStreak,
    new Date('2026-12-29T10:00:00.000Z'),
    'UTC'
  );
  assert.equal(tuesdayStatus.current, 0);
  assert.equal(tuesdayStatus.recoveryAvailable, true);
  assert.equal(tuesdayStatus.recoverableStreak, 6);

  const recovered = computeUpdatedStreak(
    saturdayStreak,
    new Date('2026-12-29T10:00:00.000Z'),
    { timeZone: 'UTC', isRecovery: true }
  );
  assert.equal(recovered.current, 7);

  assert.equal(
    canChangeRestDay(saturdayStreak, new Date('2026-12-23T12:00:00.000Z')),
    false
  );
  assert.equal(
    canChangeRestDay(saturdayStreak, new Date('2026-12-28T12:00:00.000Z')),
    true
  );
});
