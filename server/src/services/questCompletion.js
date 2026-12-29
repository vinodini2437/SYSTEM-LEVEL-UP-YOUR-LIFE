import mongoose from 'mongoose';
import { Quest } from '../models/Quest.js';
import { User } from '../models/User.js';
import { XpLog } from '../models/XpLog.js';
import {
  awardQuestProgressInSession,
  executeAtomicQuestCompletion,
} from './completeQuestCore.js';

function createDeps() {
  return {
    startSession: () => mongoose.startSession(),
    QuestModel: Quest,
    XpLogModel: XpLog,
    UserModel: User,
  };
}

export async function completeQuestWithXp({ questId, userId }) {
  try {
    return await executeAtomicQuestCompletion(createDeps(), { questId, userId });
  } catch (err) {
    if (err?.code === 11000) {
      const conflict = new Error('Quest is already completed');
      conflict.statusCode = 409;
      throw conflict;
    }
    throw err;
  }
}

export async function backfillSingleQuestWithXp(quest) {
  const deps = createDeps();
  const session = await deps.startSession();
  try {
    await session.withTransaction(async () => {
      await awardQuestProgressInSession(
        deps,
        {
          userId: quest.userId,
          questId: quest._id,
          xpReward: quest.xpReward,
          stat: quest.stat,
          logCreatedAt: quest.completedAt || quest.updatedAt || new Date(),
        },
        session
      );
    });
  } finally {
    await session.endSession();
  }
}
