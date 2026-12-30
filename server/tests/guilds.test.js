import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_GUILD_MEMBERS,
  assertGuildCreator,
  executeClaimGuildQuest,
  executeJoinGuildByCode,
  parseGuildCreateInput,
  parseGuildJoinInput,
  parseGuildQuestInput,
} from '../src/services/guildCore.js';

test('validates guild create, join, and creator shared quest inputs', () => {
  assert.deepEqual(parseGuildCreateInput({ name: ' Shadow Squad ', description: ' Daily ' }), {
    name: 'Shadow Squad',
    description: 'Daily',
  });
  assert.throws(() => parseGuildCreateInput({ name: 'ab' }), { statusCode: 400 });

  assert.deepEqual(parseGuildJoinInput({ inviteCode: ' ab12cd34 ' }), {
    inviteCode: 'AB12CD34',
  });
  assert.throws(() => parseGuildJoinInput({ inviteCode: '!!' }), { statusCode: 400 });

  const q = parseGuildQuestInput({
    title: ' Build Guild API ',
    difficulty: 'A',
    stat: 'coding',
    xpReward: 99999,
  });
  assert.equal(q.xpReward, 150);
});

test('enforces max 10 members, creator-only shared quest control, and 1 claim per member', async () => {
  const guilds = [
    {
      _id: 'g1',
      name: 'Alpha Guild',
      inviteCode: 'ALPHA123',
      creatorId: 'u1',
      members: Array.from({ length: 9 }, (_, i) => ({
        userId: `u${i + 1}`,
        role: i === 0 ? 'creator' : 'member',
      })),
    },
  ];
  const guildQuests = [
    {
      _id: 'gq1',
      guildId: 'g1',
      creatorId: 'u1',
      title: 'Team Sprint',
      difficulty: 'C',
      stat: 'coding',
      xpReward: 40,
    },
  ];
  const claims = [];
  const users = [
    { _id: 'u1', level: 1, xp: 0, coins: 0, rank: 'E', timezone: 'UTC', stats: {} },
    { _id: 'u10', level: 1, xp: 0, coins: 0, rank: 'E', timezone: 'UTC', stats: {} },
  ];
  const xpLogs = [];

  const GuildModel = {
    async findOneAndUpdate(filter, update) {
      const g = guilds.find((item) => item.inviteCode === filter.inviteCode);
      if (!g) return null;
      const alreadyMember = g.members.some((m) => m.userId === filter['members.userId'].$ne);
      const hasTen = g.members.length >= MAX_GUILD_MEMBERS;
      if (alreadyMember || hasTen) return null;
      g.members.push(update.$push.members);
      return g;
    },
    async findOne(filter) {
      return guilds.find((item) => item.inviteCode === filter.inviteCode) || null;
    },
    findById(id) {
      return {
        session: async () => guilds.find((g) => g._id === id) || null,
      };
    },
  };

  // Non-creator blocked from managing shared quests
  assert.throws(() => assertGuildCreator(guilds[0], 'u2'), { statusCode: 403 });

  // 10th member joins cleanly
  const joined10 = await executeJoinGuildByCode(
    { GuildModel },
    { userId: 'u10', inviteCode: 'ALPHA123' }
  );
  assert.equal(joined10.members.length, 10);

  // 11th member rejected (max 10)
  await assert.rejects(
    () =>
      executeJoinGuildByCode(
        { GuildModel },
        { userId: 'u11', inviteCode: 'ALPHA123' }
      ),
    { statusCode: 409, message: 'Guild is full (max 10 members)' }
  );

  const deps = {
    startSession: () => ({
      async withTransaction(fn) {
        await fn();
      },
      async endSession() {},
    }),
    GuildModel,
    GuildQuestModel: {
      findOne(filter) {
        return {
          session: async () =>
            guildQuests.find(
              (q) => q._id === filter._id && q.guildId === filter.guildId
            ) || null,
        };
      },
    },
    GuildQuestClaimModel: {
      findOne(filter) {
        return {
          session: async () =>
            claims.find(
              (c) =>
                c.guildQuestId === filter.guildQuestId && c.userId === filter.userId
            ) || null,
        };
      },
      async create(docs) {
        claims.push(...docs);
        return docs;
      },
    },
    XpLogModel: {
      async create(docs) {
        xpLogs.push(...docs);
        return docs;
      },
    },
    UserModel: {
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
    },
  };

  // Non-member rejected
  await assert.rejects(
    () =>
      executeClaimGuildQuest(deps, {
        guildId: 'g1',
        guildQuestId: 'gq1',
        userId: 'outsider',
      }),
    { statusCode: 403 }
  );

  // Member u10 claims shared quest reward once (+40 XP, +8 coins)
  await executeClaimGuildQuest(deps, {
    guildId: 'g1',
    guildQuestId: 'gq1',
    userId: 'u10',
  });
  assert.equal(users[1].xp, 40);
  assert.equal(users[1].coins, 8);

  // Member u10 cannot claim same shared quest twice
  await assert.rejects(
    () =>
      executeClaimGuildQuest(deps, {
        guildId: 'g1',
        guildQuestId: 'gq1',
        userId: 'u10',
      }),
    { statusCode: 409 }
  );

  // Creator u1 can still claim their own independent completion of the shared quest
  await executeClaimGuildQuest(deps, {
    guildId: 'g1',
    guildQuestId: 'gq1',
    userId: 'u1',
  });
  assert.equal(users[0].xp, 40);
});
