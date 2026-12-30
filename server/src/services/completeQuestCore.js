import {
  DEFAULT_BOSS_STRIKE_DAMAGE,
  getDefaultBossHp,
} from '../constants/quests.js';
import { applyQuestProgress, getCoinsForQuestXp } from '../utils/progression.js';
import { applySkillCompletion } from '../utils/skills.js';
import { computeUpdatedStreak } from '../utils/streaks.js';
import { computeUnlockedTitles } from '../utils/titles.js';
import {
  getDateKeyInTimeZone,
  getWeekKeyInTimeZone,
  normalizeTimeZone,
} from '../utils/timezone.js';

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
  {
    userId,
    questId,
    xpReward,
    stat,
    questType = 'main',
    questSkill = null,
    awardCoins = true,
    isBoss = false,
    isRecovery = false,
    rewardDayKey = 'once',
    rewardWeekKey = null,
    logCreatedAt,
  },
  session
) {
  const completedAt = logCreatedAt || new Date();
  const user = await UserModel.findById(userId).session(session);
  if (!user) {
    throw httpError(404, 'User not found');
  }

  const timeZone = normalizeTimeZone(user.timezone);
  const effectiveDayKey =
    rewardDayKey === 'once'
      ? 'once'
      : rewardDayKey || getDateKeyInTimeZone(completedAt, timeZone);

  const createdLogs = await XpLogModel.create(
    [
      {
        userId,
        questId,
        amount: xpReward,
        rewardDayKey: effectiveDayKey,
        questType,
        questStat: stat,
        rewardWeekKey:
          rewardWeekKey || getWeekKeyInTimeZone(completedAt, timeZone),
        createdAt: completedAt,
      },
    ],
    { session }
  );

  const previousLevel = user.level;
  const progressed = applyQuestProgress(user, xpReward, stat);
  user.level = progressed.level;
  user.xp = progressed.xp;
  user.rank = progressed.rank;
  user.stats = progressed.stats;

  if (awardCoins) {
    user.coins = (user.coins ?? 0) + getCoinsForQuestXp(xpReward);
  }

  if (questType === 'daily' || isRecovery) {
    user.streak = computeUpdatedStreak(user.streak, completedAt, {
      timeZone,
      isRecovery,
    });
  }

  if (isBoss) {
    user.bossesDefeated = (user.bossesDefeated ?? 0) + 1;
  }

  if (questSkill) {
    const skillResult = applySkillCompletion(user.skillProgress, questSkill);
    user.skillProgress = skillResult.skillProgress;
  }

  if (awardCoins) {
    user.completedQuestCount = (user.completedQuestCount ?? 0) + 1;
  }
  user.unlockedTitles = computeUnlockedTitles(user);

  await user.save({ session });

  return {
    user,
    xpLog: createdLogs[0],
    previousLevel,
    levelsGained: progressed.levelsGained,
  };
}

/**
 * Atomically completes a quest (respecting repeating daily quests per user timezone),
 * logs XP once per reward window, and updates progression.
 */
export async function executeAtomicQuestCompletion(
  { startSession, QuestModel, XpLogModel, UserModel },
  { questId, userId, now = new Date() }
) {
  const session = await startSession();
  let result = null;

  try {
    await session.withTransaction(async () => {
      const quest = await QuestModel.findOne({ _id: questId, userId }).session(session);
      if (!quest) {
        throw httpError(404, 'Quest not found');
      }

      const user = await UserModel.findById(userId).session(session);
      if (!user) {
        throw httpError(404, 'User not found');
      }

      const timeZone = normalizeTimeZone(user.timezone);
      const completedAt = now instanceof Date ? now : new Date(now);
      const todayKey = getDateKeyInTimeZone(completedAt, timeZone);
      const weekKey = getWeekKeyInTimeZone(completedAt, timeZone);
      const isRepeatingDaily = quest.type === 'daily' && !quest.isRecovery;

      let completedQuest;
      let rewardDayKey = 'once';

      if (isRepeatingDaily) {
        if (quest.lastCompletedDayKey === todayKey) {
          throw httpError(409, 'Daily quest already completed today');
        }
        rewardDayKey = todayKey;
        completedQuest = await QuestModel.findOneAndUpdate(
          {
            _id: questId,
            userId,
            lastCompletedDayKey: { $ne: todayKey },
          },
          {
            $set: {
              status: 'done',
              completedAt,
              lastCompletedDayKey: todayKey,
            },
          },
          { new: true, session }
        );
        if (!completedQuest) {
          throw httpError(409, 'Daily quest already completed today');
        }
      } else {
        if (quest.status !== 'pending') {
          throw httpError(409, 'Quest is already completed');
        }
        const updateSet = {
          status: 'done',
          completedAt,
          lastCompletedDayKey: todayKey,
        };
        if (quest.type === 'boss') {
          updateSet.bossMaxHp = quest.bossMaxHp ?? getDefaultBossHp(quest.difficulty);
          updateSet.bossCurrentHp = 0;
          updateSet.weekKey = quest.weekKey || weekKey;
        }
        completedQuest = await QuestModel.findOneAndUpdate(
          { _id: questId, userId, status: 'pending' },
          { $set: updateSet },
          { new: true, session }
        );
        if (!completedQuest) {
          throw httpError(409, 'Quest is already completed');
        }
      }

      const progression = await awardQuestProgressInSession(
        { XpLogModel, UserModel },
        {
          userId,
          questId: completedQuest._id,
          xpReward: completedQuest.xpReward,
          stat: completedQuest.stat,
          questType: completedQuest.type,
          questSkill: completedQuest.skill ?? null,
          isBoss: completedQuest.type === 'boss',
          isRecovery: Boolean(completedQuest.isRecovery),
          rewardDayKey,
          rewardWeekKey: completedQuest.weekKey || weekKey,
          logCreatedAt: completedAt,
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
  { questId, userId, damage = DEFAULT_BOSS_STRIKE_DAMAGE, now = new Date() }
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

      const user = await UserModel.findById(userId).session(session);
      if (!user) {
        throw httpError(404, 'User not found');
      }

      const timeZone = normalizeTimeZone(user.timezone);
      const completedAt = now instanceof Date ? now : new Date(now);
      const todayKey = getDateKeyInTimeZone(completedAt, timeZone);
      const weekKey = quest.weekKey || getWeekKeyInTimeZone(completedAt, timeZone);

      const defeatedQuest = await QuestModel.findOneAndUpdate(
        { _id: questId, userId, status: 'pending' },
        {
          $set: {
            status: 'done',
            completedAt,
            lastCompletedDayKey: todayKey,
            bossMaxHp: maxHp,
            bossCurrentHp: 0,
            weekKey,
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
          questType: 'boss',
          questSkill: defeatedQuest.skill ?? null,
          isBoss: true,
          rewardDayKey: 'once',
          rewardWeekKey: weekKey,
          logCreatedAt: completedAt,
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
