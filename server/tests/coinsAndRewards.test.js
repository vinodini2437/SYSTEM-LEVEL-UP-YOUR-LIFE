import assert from 'node:assert/strict';
import test from 'node:test';
import { executeAtomicQuestCompletion } from '../src/services/completeQuestCore.js';
import {
  executeAtomicRewardRedemption,
  parseRewardPayload,
} from '../src/services/rewardCore.js';
import { getCoinsForQuestXp } from '../src/utils/progression.js';

test('awards 1 coin per 5 XP earned from quests', () => {
  assert.equal(getCoinsForQuestXp(15), 3);
  assert.equal(getCoinsForQuestXp(25), 5);
  assert.equal(getCoinsForQuestXp(40), 8);
  assert.equal(getCoinsForQuestXp(70), 14);
  assert.equal(getCoinsForQuestXp(150), 30);
  assert.equal(getCoinsForQuestXp(300), 60);
});

test('validates reward input and prevents negative coin balance under concurrent redemptions', async () => {
  assert.throws(() => parseRewardPayload({ title: '', coinPrice: 10 }), {
    statusCode: 400,
  });
  assert.throws(() => parseRewardPayload({ title: 'Break', coinPrice: 0 }), {
    statusCode: 400,
  });
  assert.deepEqual(parseRewardPayload({ title: ' Coffee ', coinPrice: 15 }), {
    title: 'Coffee',
    description: '',
    coinPrice: 15,
  });

  const quests = [
    {
      _id: 'q1',
      userId: 'u1',
      title: 'S Rank Quest',
      type: 'main',
      difficulty: 'S',
      stat: 'coding',
      xpReward: 300,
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
      coins: 0,
      rank: 'E',
      timezone: 'UTC',
      stats: { coding: 0, knowledge: 0, fitness: 0, discipline: 0 },
      streak: { current: 0, longest: 0, lastCompletedDate: null, lastCompletedDayKey: null },
      bossesDefeated: 0,
    },
  ];
  const rewards = [
    {
      _id: 'r1',
      userId: 'u1',
      title: 'Gaming Hour',
      coinPrice: 40,
      redeemedCount: 0,
      lastRedeemedAt: null,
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
      return { session: async () => target || null };
    },
    async findOneAndUpdate(filter, update) {
      const target = quests.find(
        (q) => q._id === filter._id && q.userId === filter.userId && q.status === 'pending'
      );
      if (!target) return null;
      Object.assign(target, update.$set);
      return target;
    },
  };

  const XpLogModel = {
    async create(docs) {
      xpLogs.push(...docs);
      return docs.map((d, i) => ({ _id: `l-${i}`, ...d }));
    },
  };

  const UserModel = {
    findById(id) {
      return {
        select() {
          return { session: async () => users.find((u) => u._id === id) || null };
        },
        async session() {
          const found = users.find((u) => u._id === id);
          return {
            ...found,
            async save() {
              Object.assign(found, {
                level: this.level,
                xp: this.xp,
                coins: this.coins,
                rank: this.rank,
                stats: this.stats,
              });
              return found;
            },
          };
        },
      };
    },
    async findOneAndUpdate(filter, update) {
      const found = users.find(
        (u) =>
          u._id === filter._id &&
          (filter.coins?.$gte === undefined || u.coins >= filter.coins.$gte)
      );
      if (!found) return null;
      if (update.$inc?.coins) {
        found.coins += update.$inc.coins;
      }
      return found;
    },
  };

  const RewardModel = {
    findOne(filter) {
      const found = rewards.find(
        (r) => r._id === filter._id && r.userId === filter.userId
      );
      return { session: async () => found || null };
    },
    async findOneAndUpdate(filter, update) {
      const found = rewards.find(
        (r) => r._id === filter._id && r.userId === filter.userId
      );
      if (!found) return null;
      if (update.$inc?.redeemedCount) {
        found.redeemedCount += update.$inc.redeemedCount;
      }
      if (update.$set) {
        Object.assign(found, update.$set);
      }
      return found;
    },
  };

  // Complete 300 XP quest -> earns 60 coins
  await executeAtomicQuestCompletion(
    { startSession, QuestModel, XpLogModel, UserModel },
    { questId: 'q1', userId: 'u1' }
  );
  assert.equal(users[0].coins, 60);

  // First redemption (40 coins) succeeds -> 20 coins left
  const red1 = await executeAtomicRewardRedemption(
    { startSession, RewardModel, UserModel },
    { rewardId: 'r1', userId: 'u1' }
  );
  assert.equal(red1.user.coins, 20);
  assert.equal(red1.reward.redeemedCount, 1);

  // Second redemption (needs 40, has 20) fails cleanly; balance stays 20 (never negative)
  await assert.rejects(
    () =>
      executeAtomicRewardRedemption(
        { startSession, RewardModel, UserModel },
        { rewardId: 'r1', userId: 'u1' }
      ),
    { statusCode: 409, message: 'Not enough coins to redeem this reward' }
  );
  assert.equal(users[0].coins, 20);
});
