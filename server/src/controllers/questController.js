import mongoose from 'mongoose';
import { getDefaultBossHp, getXpForDifficulty } from '../constants/quests.js';
import { Quest, formatQuest } from '../models/Quest.js';
import { User, formatUser } from '../models/User.js';
import { XpLog, formatXpLog } from '../models/XpLog.js';
import {
  completeQuestWithXp,
  strikeBossQuestWithXp,
} from '../services/questCompletion.js';
import {
  createHttpError,
  parseBossStrikeInput,
  parseQuestFilters,
  parseQuestPayload,
} from '../utils/questInput.js';
import { getEffectiveStreak } from '../utils/streaks.js';
import { getUnlockedSkills } from '../utils/skills.js';
import { getWeekKeyInTimeZone, normalizeTimeZone } from '../utils/timezone.js';

function assertValidObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, 'Invalid quest id');
  }
}

async function getUserTimeZoneAndSkills(userId) {
  const user = await User.findById(userId).select('timezone skillProgress');
  return {
    timeZone: normalizeTimeZone(user?.timezone),
    unlockedSkills: getUnlockedSkills(user?.skillProgress),
  };
}

function assertSkillUnlocked(skill, unlockedSkills) {
  if (skill && !unlockedSkills.includes(skill)) {
    throw createHttpError(
      403,
      `Skill "${skill}" is locked. Complete 5 quests in the previous skill to unlock it.`
    );
  }
}

async function assertWeeklyBossAvailable(userId, timeZone, excludeQuestId = null) {
  const weekKey = getWeekKeyInTimeZone(new Date(), timeZone);
  const questQuery = { userId, type: 'boss', weekKey };
  if (excludeQuestId) {
    questQuery._id = { $ne: excludeQuestId };
  }

  const [existingQuest, existingBossLog] = await Promise.all([
    Quest.exists(questQuery),
    XpLog.exists({ userId, questType: 'boss', rewardWeekKey: weekKey }),
  ]);

  if (existingQuest || existingBossLog) {
    throw createHttpError(409, 'Only one boss quest is allowed per week');
  }

  return weekKey;
}

export async function listQuests(req, res, next) {
  try {
    const filters = parseQuestFilters(req.query);
    const { timeZone } = await getUserTimeZoneAndSkills(req.userId);
    const dbQuery = { userId: req.userId };
    if (filters.type) {
      dbQuery.type = filters.type;
    }

    const quests = await Quest.find(dbQuery).sort({ createdAt: -1 });
    let formatted = quests.map((q) => formatQuest(q, timeZone));

    if (filters.status) {
      formatted = formatted.filter((q) => q.status === filters.status);
    }

    formatted.sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === 'pending' ? -1 : 1;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return res.status(200).json({
      quests: formatted,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createQuest(req, res, next) {
  try {
    const data = parseQuestPayload(req.body, { partial: false });
    const { timeZone, unlockedSkills } = await getUserTimeZoneAndSkills(req.userId);

    assertSkillUnlocked(data.skill, unlockedSkills);

    if (data.type === 'boss') {
      data.weekKey = await assertWeeklyBossAvailable(req.userId, timeZone);
    }

    const quest = await Quest.create({
      ...data,
      userId: req.userId,
      status: 'pending',
      completedAt: null,
    });

    return res.status(201).json({
      quest: formatQuest(quest, timeZone),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createRecoveryQuest(req, res, next) {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      throw createHttpError(404, 'User not found');
    }

    const timeZone = normalizeTimeZone(user.timezone);
    const effective = getEffectiveStreak(user.streak, new Date(), timeZone);
    if (!effective.recoveryAvailable) {
      throw createHttpError(400, 'Streak recovery quest is not currently available');
    }

    const existingPending = await Quest.findOne({
      userId: req.userId,
      isRecovery: true,
      status: 'pending',
    });
    if (existingPending) {
      return res.status(200).json({
        quest: formatQuest(existingPending, timeZone),
      });
    }

    const quest = await Quest.create({
      userId: req.userId,
      title: 'Streak Recovery: Quick 10-Minute Reset',
      description:
        'Complete this easy recovery quest today to restore your streak without losing XP.',
      type: 'daily',
      difficulty: 'E',
      stat: 'discipline',
      xpReward: getXpForDifficulty('E'),
      status: 'pending',
      isRecovery: true,
    });

    return res.status(201).json({
      quest: formatQuest(quest, timeZone),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const updates = parseQuestPayload(req.body, { partial: true });
    const { timeZone, unlockedSkills } = await getUserTimeZoneAndSkills(req.userId);

    if (updates.skill) {
      assertSkillUnlocked(updates.skill, unlockedSkills);
    }

    const existing = await Quest.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!existing) {
      throw createHttpError(404, 'Quest not found');
    }

    const nextType = updates.type ?? existing.type;
    const nextDifficulty = updates.difficulty ?? existing.difficulty;

    if (nextType === 'boss') {
      const nextMaxHp = getDefaultBossHp(nextDifficulty);
      if (existing.type !== 'boss') {
        updates.weekKey = await assertWeeklyBossAvailable(
          req.userId,
          timeZone,
          existing._id
        );
        updates.bossMaxHp = nextMaxHp;
        updates.bossCurrentHp = existing.status === 'done' ? 0 : nextMaxHp;
      } else if (updates.difficulty && existing.status === 'pending') {
        updates.bossMaxHp = nextMaxHp;
        updates.bossCurrentHp = Math.min(existing.bossCurrentHp ?? nextMaxHp, nextMaxHp);
      }
    } else if (existing.type === 'boss') {
      updates.bossMaxHp = null;
      updates.bossCurrentHp = null;
      updates.weekKey = null;
    }

    const quest = await Quest.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: updates },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      quest: formatQuest(quest, timeZone),
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.id);

    const quest = await Quest.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!quest) {
      throw createHttpError(404, 'Quest not found');
    }

    return res.status(200).json({
      message: 'Quest deleted',
      id: quest._id.toString(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function completeQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.id);

    const result = await completeQuestWithXp({
      questId: req.params.id,
      userId: req.userId,
    });

    const timeZone = normalizeTimeZone(result.user.timezone);

    return res.status(200).json({
      quest: formatQuest(result.quest, timeZone),
      user: formatUser(result.user),
      xpLog: formatXpLog(result.xpLog),
      previousLevel: result.previousLevel,
      levelsGained: result.levelsGained,
      leveledUp: result.levelsGained > 0,
    });
  } catch (err) {
    return next(err);
  }
}

export async function strikeBossQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const damage = parseBossStrikeInput(req.body);

    const result = await strikeBossQuestWithXp({
      questId: req.params.id,
      userId: req.userId,
      damage,
    });

    const timeZone = result.user
      ? normalizeTimeZone(result.user.timezone)
      : (await getUserTimeZoneAndSkills(req.userId)).timeZone;

    return res.status(200).json({
      defeated: result.defeated,
      damageDealt: result.damageDealt,
      quest: formatQuest(result.quest, timeZone),
      user: result.user ? formatUser(result.user) : null,
      xpLog: result.xpLog ? formatXpLog(result.xpLog) : null,
      previousLevel: result.previousLevel,
      levelsGained: result.levelsGained,
      leveledUp: result.levelsGained > 0,
    });
  } catch (err) {
    return next(err);
  }
}
