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
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    versionKey: false,
  }
);

xpLogSchema.index({ userId: 1, questId: 1 }, { unique: true });
xpLogSchema.index({ userId: 1, createdAt: -1 });

export function formatXpLog(log) {
  const populatedQuest =
    log.questId && typeof log.questId === 'object' && '_id' in log.questId
      ? log.questId
      : null;

  return {
    id: log._id.toString(),
    userId: log.userId.toString(),
    questId: populatedQuest ? populatedQuest._id.toString() : log.questId.toString(),
    questTitle: populatedQuest?.title ?? null,
    questType: populatedQuest?.type ?? null,
    questDifficulty: populatedQuest?.difficulty ?? null,
    questStat: populatedQuest?.stat ?? null,
    amount: log.amount,
    createdAt: log.createdAt,
  };
}

export const XpLog = mongoose.model('XpLog', xpLogSchema);
