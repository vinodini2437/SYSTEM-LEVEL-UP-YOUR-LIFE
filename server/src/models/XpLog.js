import mongoose from 'mongoose';

const xpLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    questId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quest',
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    rewardDayKey: {
      type: String,
      default: 'once',
    },
    questType: {
      type: String,
      default: null,
    },
    questStat: {
      type: String,
      default: null,
    },
    rewardWeekKey: {
      type: String,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

xpLogSchema.index({ userId: 1, questId: 1, rewardDayKey: 1 }, { unique: true });
xpLogSchema.index({ userId: 1, createdAt: -1 });
xpLogSchema.index({ userId: 1, questType: 1, rewardWeekKey: 1 });

export function formatXpLog(log) {
  const populatedQuest =
    log.questId && typeof log.questId === 'object' && '_id' in log.questId
      ? log.questId
      : null;

  const fallbackTitle =
    populatedQuest?.title ??
    (log.questType === 'focus'
      ? 'Focus Dungeon Session'
      : log.questType === 'guild'
        ? 'Guild Shared Quest'
        : null);

  return {
    id: log._id.toString(),
    userId: log.userId.toString(),
    questId: populatedQuest ? populatedQuest._id.toString() : log.questId.toString(),
    questTitle: fallbackTitle,
    questType: populatedQuest?.type ?? log.questType ?? null,
    questDifficulty: populatedQuest?.difficulty ?? null,
    questStat: populatedQuest?.stat ?? log.questStat ?? null,
    amount: log.amount,
    rewardDayKey: log.rewardDayKey ?? 'once',
    createdAt: log.createdAt,
  };
}

export async function ensureXpLogIndexes() {
  try {
    const indexes = await XpLog.collection.indexes();
    const legacy = indexes.find(
      (idx) =>
        idx.unique &&
        idx.key &&
        idx.key.userId === 1 &&
        idx.key.questId === 1 &&
        idx.key.rewardDayKey === undefined
    );
    if (legacy?.name) {
      await XpLog.collection.dropIndex(legacy.name);
    }
  } catch {
    // Collection may not exist yet on first run
  }
  await XpLog.syncIndexes();
}

export const XpLog = mongoose.model('XpLog', xpLogSchema);
