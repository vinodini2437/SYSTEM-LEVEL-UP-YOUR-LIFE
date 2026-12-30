import assert from 'node:assert/strict';
import test from 'node:test';
import {
  awardQuestProgressInSession,
  executeAtomicQuestCompletion,
} from '../src/services/completeQuestCore.js';

function createInMemoryHarness({ failOnUserSave = false } = {}) {
  const quests = [
    {
      _id: 'q1',
      userId: 'u1',
      title: 'Boss Fight',
      type: 'boss',
      difficulty: 'S',
      stat: 'coding',
      xpReward: 300,
      status: 'pending',
      completedAt: null,
    },
  ];
  const users = [
    {
      _id: 'u1',
      level: 1,
      xp: 50,
      rank: 'E',
      stats: { coding: 0, knowledge: 0, fitness: 0, discipline: 0 },
    },
  ];
  const xpLogs = [];

  let snapshot = null;

  const startSession = () => ({
    async withTransaction(fn) {
      snapshot = {
        quests: structuredClone(quests),
        users: structuredClone(users),
        xpLogs: structuredClone(xpLogs),
      };
      try {
        await fn();
      } catch (err) {
        quests.splice(0, quests.length, ...snapshot.quests);
        users.splice(0, users.length, ...snapshot.users);
        xpLogs.splice(0, xpLogs.length, ...snapshot.xpLogs);
        throw err;
      }
    },
    async endSession() {},
  });

  const QuestModel = {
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
    findOne(filter) {
      const target = quests.find(
        (q) => q._id === filter._id && q.userId === filter.userId
      );
      return {
        session: async () => target || null,
        select() {
          return {
            session: async () => target || null,
          };
        },
      };
    },
  };

  const XpLogModel = {
    async create(docs) {
      for (const doc of docs) {
        const duplicate = xpLogs.some(
          (log) => log.userId === doc.userId && log.questId === doc.questId
        );
        if (duplicate) {
          const err = new Error('Duplicate XpLog');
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
              if (failOnUserSave) {
                throw new Error('Simulated DB failure during user save');
              }
              Object.assign(found, {
                level: this.level,
                xp: this.xp,
                rank: this.rank,
                stats: this.stats,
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

test('completing a pending quest awards XP once and blocks duplicate completion', async () => {
  const harness = createInMemoryHarness();

  const first = await executeAtomicQuestCompletion(harness.deps, {
    questId: 'q1',
    userId: 'u1',
  });

  assert.equal(first.quest.status, 'done');
  assert.equal(first.user.level, 3);
  assert.equal(first.user.xp, 50);
  assert.equal(first.levelsGained, 2);
  assert.equal(first.user.stats.coding, 1);
  assert.equal(harness.xpLogs.length, 1);

  await assert.rejects(
    () =>
      executeAtomicQuestCompletion(harness.deps, {
        questId: 'q1',
        userId: 'u1',
      }),
    { statusCode: 409, message: 'Quest is already completed' }
  );

  // XP, level, stats, and log count remain unchanged after duplicate attempt
  assert.equal(harness.users[0].level, 3);
  assert.equal(harness.users[0].xp, 50);
  assert.equal(harness.users[0].stats.coding, 1);
  assert.equal(harness.xpLogs.length, 1);
});

test('rolls back quest status and XpLog if user update fails inside transaction', async () => {
  const harness = createInMemoryHarness({ failOnUserSave: true });

  await assert.rejects(
    () =>
      executeAtomicQuestCompletion(harness.deps, {
        questId: 'q1',
        userId: 'u1',
      }),
    { message: 'Simulated DB failure during user save' }
  );

  assert.equal(harness.quests[0].status, 'pending');
  assert.equal(harness.quests[0].completedAt, null);
  assert.equal(harness.xpLogs.length, 0);
  assert.equal(harness.users[0].level, 1);
  assert.equal(harness.users[0].xp, 50);
});

test('deleting a completed quest preserves earned XP, level, rank, and stats', async () => {
  const harness = createInMemoryHarness();

  await executeAtomicQuestCompletion(harness.deps, {
    questId: 'q1',
    userId: 'u1',
  });

  // Simulate deleting the completed quest document
  harness.quests.splice(0, harness.quests.length);

  assert.equal(harness.quests.length, 0);
  assert.equal(harness.users[0].level, 3);
  assert.equal(harness.users[0].xp, 50);
  assert.equal(harness.users[0].rank, 'E');
  assert.equal(harness.users[0].stats.coding, 1);
  assert.equal(harness.xpLogs.length, 1);
});

test('backfill progress helper blocks duplicate XpLog for the same quest', async () => {
  const harness = createInMemoryHarness();
  const session = harness.deps.startSession();

  await session.withTransaction(async () => {
    await awardQuestProgressInSession(
      harness.deps,
      {
        userId: 'u1',
        questId: 'q1',
        xpReward: 300,
        stat: 'coding',
        logCreatedAt: new Date(),
      },
      session
    );
  });

  await assert.rejects(
    () =>
      session.withTransaction(async () => {
        await awardQuestProgressInSession(
          harness.deps,
          {
            userId: 'u1',
            questId: 'q1',
            xpReward: 300,
            stat: 'coding',
            logCreatedAt: new Date(),
          },
          session
        );
      }),
    { code: 11000 }
  );

  assert.equal(harness.xpLogs.length, 1);
  assert.equal(harness.users[0].level, 3);
  assert.equal(harness.users[0].xp, 50);
});
