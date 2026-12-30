import assert from 'node:assert/strict';
import test from 'node:test';
import {
  executeAtomicBossStrike,
  executeAtomicQuestCompletion,
} from '../src/services/completeQuestCore.js';
import { parseBossStrikeInput } from '../src/utils/questInput.js';
import { computeUpdatedStreak, getEffectiveStreak } from '../src/utils/streaks.js';

function createBossHarness() {
  const quests = [
    {
      _id: 'b1',
      userId: 'u1',
      title: 'Igris Raid',
      type: 'boss',
      difficulty: 'B',
      stat: 'coding',
      xpReward: 70,
      status: 'pending',
      bossMaxHp: 50,
      bossCurrentHp: 50,
      completedAt: null,
    },
    {
      _id: 'd1',
      userId: 'u1',
      title: 'Daily Pushups',
      type: 'daily',
      difficulty: 'E',
      stat: 'fitness',
      xpReward: 15,
      status: 'pending',
      bossMaxHp: null,
      bossCurrentHp: null,
      completedAt: null,
    },
  ];

  const users = [
    {
      _id: 'u1',
      level: 1,
      xp: 0,
      rank: 'E',
      stats: { coding: 0, knowledge: 0, fitness: 0, discipline: 0 },
      streak: { current: 0, longest: 0, lastCompletedDate: null },
      bossesDefeated: 0,
    },
  ];

  const xpLogs = [];

  const startSession = () => ({
    async withTransaction(fn) {
      const snap = {
        quests: structuredClone(quests),
        users: structuredClone(users),
        xpLogs: structuredClone(xpLogs),
      };
      try {
        await fn();
      } catch (err) {
        quests.splice(0, quests.length, ...snap.quests);
        users.splice(0, users.length, ...snap.users);
        xpLogs.splice(0, xpLogs.length, ...snap.xpLogs);
        throw err;
      }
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
      const target = quests.find(
        (q) =>
          q._id === filter._id &&
          q.userId === filter.userId &&
          (filter.status === undefined || q.status === filter.status)
      );
      if (!target) return null;
      Object.assign(target, update.$set);
      return target;
    },
  };

  const XpLogModel = {
    async create(docs) {
      for (const doc of docs) {
        const dup = xpLogs.some(
          (l) => l.userId === doc.userId && l.questId === doc.questId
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

test('streak increments daily, stays flat same-day, resets after gap, and tracks longest', () => {
  const day1 = computeUpdatedStreak(null, '2026-12-01T10:00:00.000Z');
  assert.equal(day1.current, 1);
  assert.equal(day1.longest, 1);

  const sameDay = computeUpdatedStreak(day1, '2026-12-01T22:00:00.000Z');
  assert.equal(sameDay.current, 1);
  assert.equal(sameDay.longest, 1);

  const day2 = computeUpdatedStreak(sameDay, '2026-12-02T08:00:00.000Z');
  assert.equal(day2.current, 2);
  assert.equal(day2.longest, 2);

  const afterGap = computeUpdatedStreak(day2, '2026-12-05T08:00:00.000Z');
  assert.equal(afterGap.current, 1);
  assert.equal(afterGap.longest, 2);

  assert.equal(
    getEffectiveStreak(day2, new Date('2026-12-02T23:00:00.000Z'), 'UTC').completedToday,
    true
  );
  assert.deepEqual(
    getEffectiveStreak(day2, new Date('2026-12-03T12:00:00.000Z'), 'UTC').atRisk,
    true
  );
  assert.equal(
    getEffectiveStreak(day2, new Date('2026-12-04T12:00:00.000Z'), 'UTC').current,
    0
  );
});

test('boss battle strike reduces HP without early XP, defeats at 0 HP once, and blocks non-boss/duplicate strikes', async () => {
  assert.equal(parseBossStrikeInput({}), 25);
  assert.equal(parseBossStrikeInput({ damage: 40 }), 40);
  assert.throws(() => parseBossStrikeInput({ damage: 0 }), { statusCode: 400 });

  const harness = createBossHarness();

  await assert.rejects(
    () =>
      executeAtomicBossStrike(harness.deps, {
        questId: 'd1',
        userId: 'u1',
        damage: 25,
      }),
    { statusCode: 400, message: 'Only boss quests can be struck' }
  );

  // First hit: 50 -> 25 HP, no XP yet
  const hit1 = await executeAtomicBossStrike(harness.deps, {
    questId: 'b1',
    userId: 'u1',
    damage: 25,
  });
  assert.equal(hit1.defeated, false);
  assert.equal(hit1.damageDealt, 25);
  assert.equal(hit1.quest.bossCurrentHp, 25);
  assert.equal(harness.xpLogs.length, 0);
  assert.equal(harness.users[0].bossesDefeated, 0);

  // Final blow: 25 -> 0 HP, awards XP once, increments bossesDefeated (boss does not increment daily streak)
  const hit2 = await executeAtomicBossStrike(harness.deps, {
    questId: 'b1',
    userId: 'u1',
    damage: 25,
  });
  assert.equal(hit2.defeated, true);
  assert.equal(hit2.quest.status, 'done');
  assert.equal(hit2.quest.bossCurrentHp, 0);
  assert.equal(harness.users[0].xp, 70);
  assert.equal(harness.users[0].stats.coding, 1);
  assert.equal(harness.users[0].streak.current, 0);
  assert.equal(harness.users[0].bossesDefeated, 1);
  assert.equal(harness.xpLogs.length, 1);

  // Subsequent strike or complete rejected with 409
  await assert.rejects(
    () =>
      executeAtomicBossStrike(harness.deps, {
        questId: 'b1',
        userId: 'u1',
        damage: 25,
      }),
    { statusCode: 409 }
  );
  await assert.rejects(
    () =>
      executeAtomicQuestCompletion(harness.deps, {
        questId: 'b1',
        userId: 'u1',
      }),
    { statusCode: 409 }
  );
});
