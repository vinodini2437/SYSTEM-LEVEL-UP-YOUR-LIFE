import {
  DEFAULT_BOSS_STRIKE_DAMAGE,
  getDefaultBossHp,
} from '../constants/quests.js';
import { applyQuestProgress } from '../utils/progression.js';
import { computeUpdatedStreak } from '../utils/streaks.js';

function httpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Awards XP, updates level/rank/stat/streak/bossesDefeated, and inserts an XpLog inside an active transaction session.
 */
export async function awardQuestProgressInSession(
  { XpLogModel, UserModel },
  { userId, questId, xpReward, stat, isBoss = false, logCreatedAt },
  session
) {
  const completedAt = logCreatedAt || new Date();
  const createdLogs = await XpLogModel.create(
    [
      {
        userId,
        questId,
        amount: xpReward,
        createdAt: completedAt,
      },
    ],
    { session }
  );

  const user = await UserModel.findById(userId).session(session);
  if (!user) {
    throw httpError(404, 'User not found');
  }

  const previousLevel = user.level;
  const progressed = applyQuestProgress(user, xpReward, stat);
  user.level = progressed.level;
  user.xp = progressed.xp;
  user.rank = progressed.rank;
  user.stats = progressed.stats;
  user.streak = computeUpdatedStreak(user.streak, completedAt);
  if (isBoss) {
    user.bossesDefeated = (user.bossesDefeated ?? 0) + 1;
  }

  await user.save({ session });

  return {
    user,
    xpLog: createdLogs[0],
    previousLevel,
    levelsGained: progressed.levelsGained,
  };
}

/**
 * Atomically transitions a pending quest to done, logs XP, and updates the user's progression.
 * Guarantees single XP award even under duplicate or concurrent completion requests.
 */
export async function executeAtomicQuestCompletion(
  { startSession, QuestModel, XpLogModel, UserModel },
  { questId, userId }
) {
  const session = await startSession();
  let result = null;

  try {
    await session.withTransaction(async () => {
      const completedAt = new Date();
      const completedQuest = await QuestModel.findOneAndUpdate(
        { _id: questId, userId, status: 'pending' },
        { $set: { status: 'done', completedAt } },
        { new: true, session }
      );

      if (!completedQuest) {
        const existing = await QuestModel.findOne({ _id: questId, userId })
          .select('status')
          .session(session);

        if (existing) {
          throw httpError(409, 'Quest is already completed');
        }
        throw httpError(404, 'Quest not found');
      }

      if (completedQuest.type === 'boss') {
        completedQuest.bossCurrentHp = 0;
        await QuestModel.findOneAndUpdate(
          { _id: questId, userId },
          {
            $set: {
              bossMaxHp:
                completedQuest.bossMaxHp ?? getDefaultBossHp(completedQuest.difficulty),
              bossCurrentHp: 0,
            },
          },
          { new: true, session }
        );
      }

      const progression = await awardQuestProgressInSession(
        { XpLogModel, UserModel },
        {
          userId,
          questId: completedQuest._id,
          xpReward: completedQuest.xpReward,
          stat: completedQuest.stat,
          isBoss: completedQuest.type === 'boss',
          logCreatedAt: completedQuest.completedAt,
        },
        session
      );

      result = {
        quest: completedQuest,
        user: progression.user,
        xpLog: progression.xpLog,
        previousLevel: progression.previousLevel,
        levelsGained: progression.levelsGained,
      };
    });
  } finally {
    await session.endSession();
  }

  return result;
}

/**
 * Deals damage to a pending boss quest; defeats and awards XP atomically when HP hits 0.
 */
export async function executeAtomicBossStrike(
  { startSession, QuestModel, XpLogModel, UserModel },
  { questId, userId, damage = DEFAULT_BOSS_STRIKE_DAMAGE }
) {
  const session = await startSession();
  let result = null;

  try {
    await session.withTransaction(async () => {
      const quest = await QuestModel.findOne({ _id: questId, userId }).session(session);
      if (!quest) {
        throw httpError(404, 'Quest not found');
      }
      if (quest.type !== 'boss') {
        throw httpError(400, 'Only boss quests can be struck');
      }
      if (quest.status !== 'pending') {
        throw httpError(409, 'Quest is already completed');
      }

      const maxHp = quest.bossMaxHp ?? getDefaultBossHp(quest.difficulty);
      const prevHp = quest.bossCurrentHp ?? maxHp;
      const nextHp = Math.max(0, prevHp - damage);
      const damageDealt = prevHp - nextHp;

      if (nextHp > 0) {
        const updatedQuest = await QuestModel.findOneAndUpdate(
          { _id: questId, userId, status: 'pending' },
          { $set: { bossMaxHp: maxHp, bossCurrentHp: nextHp } },
          { new: true, session }
        );

        result = {
          defeated: false,
          damageDealt,
          quest: updatedQuest,
          user: null,
          xpLog: null,
          previousLevel: null,
          levelsGained: 0,
        };
        return;
      }

      const completedAt = new Date();
      const defeatedQuest = await QuestModel.findOneAndUpdate(
        { _id: questId, userId, status: 'pending' },
        {
          $set: {
            status: 'done',
            completedAt,
            bossMaxHp: maxHp,
            bossCurrentHp: 0,
          },
        },
        { new: true, session }
      );

      if (!defeatedQuest) {
        throw httpError(409, 'Quest is already completed');
      }

      const progression = await awardQuestProgressInSession(
        { XpLogModel, UserModel },
        {
          userId,
          questId: defeatedQuest._id,
          xpReward: defeatedQuest.xpReward,
          stat: defeatedQuest.stat,
          isBoss: true,
          logCreatedAt: defeatedQuest.completedAt,
        },
        session
      );

      result = {
        defeated: true,
        damageDealt,
        quest: defeatedQuest,
        user: progression.user,
        xpLog: progression.xpLog,
        previousLevel: progression.previousLevel,
        levelsGained: progression.levelsGained,
      };
    });
  } finally {
    await session.endSession();
  }

  return result;
}
