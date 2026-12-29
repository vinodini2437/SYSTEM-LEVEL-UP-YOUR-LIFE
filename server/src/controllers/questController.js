import mongoose from 'mongoose';
import { getDefaultBossHp } from '../constants/quests.js';
import { Quest, formatQuest } from '../models/Quest.js';
import { formatUser } from '../models/User.js';
import { formatXpLog } from '../models/XpLog.js';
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

function assertValidObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createHttpError(400, 'Invalid quest id');
  }
}

export async function listQuests(req, res, next) {
  try {
    const filters = parseQuestFilters(req.query);
    const quests = await Quest.find({
      userId: req.userId,
      ...filters,
    }).sort({ status: -1, createdAt: -1 });

    return res.status(200).json({
      quests: quests.map(formatQuest),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createQuest(req, res, next) {
  try {
    const data = parseQuestPayload(req.body, { partial: false });
    const quest = await Quest.create({
      ...data,
      userId: req.userId,
      status: 'pending',
      completedAt: null,
    });

    return res.status(201).json({
      quest: formatQuest(quest),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateQuest(req, res, next) {
  try {
    assertValidObjectId(req.params.id);
    const updates = parseQuestPayload(req.body, { partial: true });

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
        updates.bossMaxHp = nextMaxHp;
        updates.bossCurrentHp = existing.status === 'done' ? 0 : nextMaxHp;
      } else if (updates.difficulty && existing.status === 'pending') {
        updates.bossMaxHp = nextMaxHp;
        updates.bossCurrentHp = Math.min(existing.bossCurrentHp ?? nextMaxHp, nextMaxHp);
      }
    } else if (existing.type === 'boss') {
      updates.bossMaxHp = null;
      updates.bossCurrentHp = null;
    }

    const quest = await Quest.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: updates },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      quest: formatQuest(quest),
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

    return res.status(200).json({
      quest: formatQuest(result.quest),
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

    return res.status(200).json({
      defeated: result.defeated,
      damageDealt: result.damageDealt,
      quest: formatQuest(result.quest),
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
