import mongoose from 'mongoose';

const rewardSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Reward title is required'],
      trim: true,
      minlength: [1, 'Reward title is required'],
      maxlength: [100, 'Reward title must be at most 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, 'Description must be at most 300 characters'],
      default: '',
    },
    coinPrice: {
      type: Number,
      required: [true, 'Coin price is required'],
      min: [1, 'Coin price must be at least 1'],
      max: [100000, 'Coin price must be at most 100000'],
    },
    redeemedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastRedeemedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

rewardSchema.index({ userId: 1, createdAt: -1 });

export function formatReward(reward) {
  return {
    id: reward._id.toString(),
    userId: reward.userId.toString(),
    title: reward.title,
    description: reward.description ?? '',
    coinPrice: reward.coinPrice,
    redeemedCount: reward.redeemedCount ?? 0,
    lastRedeemedAt: reward.lastRedeemedAt ?? null,
    createdAt: reward.createdAt,
    updatedAt: reward.updatedAt,
  };
}

export const Reward = mongoose.model('Reward', rewardSchema);
