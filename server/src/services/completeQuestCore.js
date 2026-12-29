import { applyQuestProgress } from '../utils/progression.js';

function httpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Awards XP, updates level/rank/stat, and inserts an XpLog inside an active transaction session.
 */
export async function awardQuestProgressInSession(
  { XpLogModel, UserModel },
  { userId, questId, xpReward, stat, logCreatedAt },
  session
) {
  const createdLogs = await XpLogModel.create(
    [
      {
        userId,
        questId,
        amount: xpReward,
        createdAt: logCreatedAt || new Date(),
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

      const progression = await awardQuestProgressInSession(
        { XpLogModel, UserModel },
        {
          userId,
          questId: completedQuest._id,
          xpReward: completedQuest.xpReward,
          stat: completedQuest.stat,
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
