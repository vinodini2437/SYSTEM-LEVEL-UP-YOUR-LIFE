import mongoose from 'mongoose';
import { Guild, formatGuild, generateInviteCode } from '../models/Guild.js';
import { GuildQuest, formatGuildQuest } from '../models/GuildQuest.js';
import { GuildQuestClaim } from '../models/GuildQuestClaim.js';
import { User, formatUser } from '../models/User.js';
import { XpLog, formatXpLog } from '../models/XpLog.js';
import {
  assertGuildCreator,
  executeClaimGuildQuest,
  executeJoinGuildByCode,
  isGuildMember,
  parseGuildCreateInput,
  parseGuildJoinInput,
  parseGuildQuestInput,
} from '../services/guildCore.js';
import { createHttpError } from '../utils/questInput.js';

function assertValidObjectId(id, label = 'id') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, `Invalid ${label}`);
  }
}

async function buildGuildPayload(guild, userId) {
  const populated = await Guild.findById(guild._id).populate(
    'members.userId',
    'username level rank'
  );
  const quests = await GuildQuest.find({ guildId: guild._id }).sort({ createdAt: -1 });
  const questIds = quests.map((q) => q._id);
  const claims =
    questIds.length > 0
      ? await GuildQuestClaim.find({ guildQuestId: { $in: questIds } }).select(
          'guildQuestId userId'
        )
      : [];

  const myClaimSet = new Set();
  const countMap = new Map();
  const userIdStr = userId.toString();

  for (const c of claims) {
    const qId = c.guildQuestId.toString();
    countMap.set(qId, (countMap.get(qId) || 0) + 1);
    if (c.userId.toString() === userIdStr) {
      myClaimSet.add(qId);
    }
  }

  return {
    ...formatGuild(populated, userId),
    sharedQuests: quests.map((q) =>
      formatGuildQuest(q, myClaimSet.has(q._id.toString()), countMap.get(q._id.toString()) || 0)
    ),
  };
}

export async function listMyGuilds(req, res, next) {
  try {
    const guilds = await Guild.find({ 'members.userId': req.userId }).sort({
      createdAt: -1,
    });
    const hydrated = await Promise.all(
      guilds.map((g) => buildGuildPayload(g, req.userId))
    );
    return res.status(200).json({ guilds: hydrated });
  } catch (err) {
    return next(err);
  }
}

export async function createGuild(req, res, next) {
  try {
    const { name, description } = parseGuildCreateInput(req.body);

    let inviteCode = generateInviteCode();
    while (await Guild.exists({ inviteCode })) {
      inviteCode = generateInviteCode();
    }

    const guild = await Guild.create({
      name,
      description,
      inviteCode,
      creatorId: req.userId,
      members: [
        {
          userId: req.userId,
          role: 'creator',
          joinedAt: new Date(),
        },
      ],
    });

    const hydrated = await buildGuildPayload(guild, req.userId);
    return res.status(201).json({ guild: hydrated });
  } catch (err) {
    return next(err);
  }
}

export async function joinGuild(req, res, next) {
  try {
    const { inviteCode } = parseGuildJoinInput(req.body);
    const guild = await executeJoinGuildByCode(
      { GuildModel: Guild },
      { userId: req.userId, inviteCode }
    );
    const hydrated = await buildGuildPayload(guild, req.userId);
    return res.status(200).json({ guild: hydrated });
  } catch (err) {
    return next(err);
  }
}

export async function leaveGuild(req, res, next) {
  try {
    assertValidObjectId(req.params.guildId, 'guild id');
    const guild = await Guild.findById(req.params.guildId);
    if (!guild) {
      throw createHttpError(404, 'Guild not found');
    }
    if (!isGuildMember(guild, req.userId)) {
      throw createHttpError(403, 'You are not a member of this guild');
    }

    const userIdStr = req.userId.toString();
    const remaining = guild.members.filter((m) => m.userId.toString() !== userIdStr);

    if (remaining.length === 0) {
      await Promise.all([
        GuildQuestClaim.deleteMany({ guildId: guild._id }),
        GuildQuest.deleteMany({ guildId: guild._id }),
        Guild.deleteOne({ _id: guild._id }),
      ]);
      return res.status(200).json({ message: 'Guild disbanded', disbanded: true });
    }

    if (guild.creatorId.toString() === userIdStr) {
      remaining[0].role = 'creator';
      guild.creatorId = remaining[0].userId;
    }
    guild.members = remaining;
    await guild.save();

    return res.status(200).json({ message: 'Left guild', disbanded: false });
  } catch (err) {
    return next(err);
  }
}

export async function createSharedQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.guildId, 'guild id');
    const data = parseGuildQuestInput(req.body, { partial: false });

    const guild = await Guild.findById(req.params.guildId);
    if (!guild) {
      throw createHttpError(404, 'Guild not found');
    }
    assertGuildCreator(guild, req.userId);

    const quest = await GuildQuest.create({
      ...data,
      guildId: guild._id,
      creatorId: req.userId,
    });

    return res.status(201).json({
      quest: formatGuildQuest(quest, false, 0),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateSharedQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.guildId, 'guild id');
    assertValidObjectId(req.params.questId, 'quest id');
    const updates = parseGuildQuestInput(req.body, { partial: true });

    const guild = await Guild.findById(req.params.guildId);
    if (!guild) {
      throw createHttpError(404, 'Guild not found');
    }
    assertGuildCreator(guild, req.userId);

    const quest = await GuildQuest.findOneAndUpdate(
      { _id: req.params.questId, guildId: guild._id },
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!quest) {
      throw createHttpError(404, 'Shared quest not found');
    }

    const claims = await GuildQuestClaim.find({ guildQuestId: quest._id }).select(
      'userId'
    );
    const claimedByMe = claims.some((c) => c.userId.toString() === req.userId.toString());

    return res.status(200).json({
      quest: formatGuildQuest(quest, claimedByMe, claims.length),
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteSharedQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.guildId, 'guild id');
    assertValidObjectId(req.params.questId, 'quest id');

    const guild = await Guild.findById(req.params.guildId);
    if (!guild) {
      throw createHttpError(404, 'Guild not found');
    }
    assertGuildCreator(guild, req.userId);

    const deleted = await GuildQuest.findOneAndDelete({
      _id: req.params.questId,
      guildId: guild._id,
    });
    if (!deleted) {
      throw createHttpError(404, 'Shared quest not found');
    }

    await GuildQuestClaim.deleteMany({ guildQuestId: deleted._id });

    return res.status(200).json({
      message: 'Shared quest deleted',
      id: deleted._id.toString(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function completeSharedQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.guildId, 'guild id');
    assertValidObjectId(req.params.questId, 'quest id');

    const result = await executeClaimGuildQuest(
      {
        startSession: () => mongoose.startSession(),
        GuildModel: Guild,
        GuildQuestModel: GuildQuest,
        GuildQuestClaimModel: GuildQuestClaim,
        XpLogModel: XpLog,
        UserModel: User,
      },
      {
        guildId: req.params.guildId,
        guildQuestId: req.params.questId,
        userId: req.userId,
      }
    );

    return res.status(200).json({
      user: formatUser(result.user),
      xpLog: formatXpLog(result.xpLog),
      previousLevel: result.previousLevel,
      levelsGained: result.levelsGained,
      leveledUp: result.levelsGained > 0,
    });
  } catch (err) {
    if (err?.code === 11000) {
      return next(
        createHttpError(409, 'You have already completed this shared quest')
      );
    }
    return next(err);
  }
}
