import {
  QUEST_DIFFICULTIES,
  QUEST_STATS,
  getXpForDifficulty,
} from '../constants/quests.js';
import { createHttpError } from '../utils/questInput.js';
import { awardQuestProgressInSession } from './completeQuestCore.js';

export const MAX_GUILD_MEMBERS = 10;

export function parseGuildCreateInput(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const description =
    typeof body?.description === 'string' ? body.description.trim() : '';

  if (name.length < 3 || name.length > 60) {
    throw createHttpError(400, 'Guild name must be between 3 and 60 characters');
  }
  if (description.length > 240) {
    throw createHttpError(400, 'Guild description must be at most 240 characters');
  }
  return { name, description };
}

export function parseGuildJoinInput(body) {
  const inviteCode =
    typeof body?.inviteCode === 'string' ? body.inviteCode.trim().toUpperCase() : '';
  if (!/^[A-Z0-9]{4,16}$/.test(inviteCode)) {
    throw createHttpError(400, 'Please enter a valid invite code');
  }
  return { inviteCode };
}

export function parseGuildQuestInput(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Invalid guild quest payload');
  }

  const data = {};

  if (!partial || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || title.length > 120) {
      throw createHttpError(400, 'Title must be between 1 and 120 characters');
    }
    data.title = title;
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string') {
      throw createHttpError(400, 'Description must be text');
    }
    const description = body.description.trim();
    if (description.length > 500) {
      throw createHttpError(400, 'Description must be at most 500 characters');
    }
    data.description = description;
  } else if (!partial) {
    data.description = '';
  }

  if (!partial || body.difficulty !== undefined) {
    const difficulty =
      typeof body.difficulty === 'string' ? body.difficulty.trim().toUpperCase() : '';
    if (!QUEST_DIFFICULTIES.includes(difficulty)) {
      throw createHttpError(400, 'Difficulty must be E, D, C, B, A, or S');
    }
    data.difficulty = difficulty;
    data.xpReward = getXpForDifficulty(difficulty);
  }

  if (!partial || body.stat !== undefined) {
    const stat = typeof body.stat === 'string' ? body.stat.trim().toLowerCase() : '';
    if (!QUEST_STATS.includes(stat)) {
      throw createHttpError(400, 'Stat must be coding, knowledge, fitness, or discipline');
    }
    data.stat = stat;
  }

  if (partial && Object.keys(data).length === 0) {
    throw createHttpError(400, 'Provide at least one field to update');
  }

  return data;
}

export function isGuildMember(guild, userId) {
  const needle = userId.toString();
  return (guild?.members || []).some((m) => {
    const id =
      m.userId && typeof m.userId === 'object' && '_id' in m.userId
        ? m.userId._id.toString()
        : m.userId.toString();
    return id === needle;
  });
}

export function assertGuildCreator(guild, userId) {
  if (guild.creatorId.toString() !== userId.toString()) {
    throw createHttpError(403, 'Only the guild creator can manage shared quests');
  }
}

export async function executeJoinGuildByCode(
  { GuildModel },
  { userId, inviteCode }
) {
  const updated = await GuildModel.findOneAndUpdate(
    {
      inviteCode,
      'members.userId': { $ne: userId },
      [`members.${MAX_GUILD_MEMBERS - 1}`]: { $exists: false },
    },
    {
      $push: {
        members: {
          userId,
          role: 'member',
          joinedAt: new Date(),
        },
      },
    },
    { new: true }
  );

  if (updated) {
    return updated;
  }

  const existing = await GuildModel.findOne({ inviteCode });
  if (!existing) {
    throw createHttpError(404, 'No guild found with that invite code');
  }
  if (isGuildMember(existing, userId)) {
    throw createHttpError(409, 'You are already a member of this guild');
  }
  throw createHttpError(409, `Guild is full (max ${MAX_GUILD_MEMBERS} members)`);
}

export async function executeClaimGuildQuest(
  {
    startSession,
    GuildModel,
    GuildQuestModel,
    GuildQuestClaimModel,
    XpLogModel,
    UserModel,
  },
  { guildId, guildQuestId, userId, now = new Date() }
) {
  const dbSession = await startSession();
  let result = null;

  try {
    await dbSession.withTransaction(async () => {
      const guild = await GuildModel.findById(guildId).session(dbSession);
      if (!guild) {
        throw createHttpError(404, 'Guild not found');
      }
      if (!isGuildMember(guild, userId)) {
        throw createHttpError(403, 'Only guild members can complete shared quests');
      }

      const quest = await GuildQuestModel.findOne({
        _id: guildQuestId,
        guildId,
      }).session(dbSession);
      if (!quest) {
        throw createHttpError(404, 'Shared quest not found');
      }

      const existingClaim = await GuildQuestClaimModel.findOne({
        guildQuestId,
        userId,
      }).session(dbSession);
      if (existingClaim) {
        throw createHttpError(409, 'You have already completed this shared quest');
      }

      const claimedAt = now instanceof Date ? now : new Date(now);
      await GuildQuestClaimModel.create(
        [
          {
            guildQuestId,
            guildId,
            userId,
            xpAwarded: quest.xpReward,
            claimedAt,
          },
        ],
        { session: dbSession }
      );

      const progression = await awardQuestProgressInSession(
        { XpLogModel, UserModel },
        {
          userId,
          questId: quest._id,
          xpReward: quest.xpReward,
          stat: quest.stat,
          questType: 'guild',
          rewardDayKey: `guild-${quest._id.toString()}`,
          logCreatedAt: claimedAt,
        },
        dbSession
      );

      result = {
        quest,
        user: progression.user,
        xpLog: progression.xpLog,
        previousLevel: progression.previousLevel,
        levelsGained: progression.levelsGained,
      };
    });
  } finally {
    await dbSession.endSession();
  }

  return result;
}
