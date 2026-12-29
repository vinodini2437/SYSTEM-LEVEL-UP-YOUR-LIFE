import mongoose from 'mongoose';
import {
  QUEST_DIFFICULTIES,
  QUEST_STATS,
  QUEST_STATUSES,
  QUEST_TYPES,
} from '../constants/quests.js';

const questSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Quest title is required'],
      trim: true,
      minlength: [1, 'Quest title is required'],
      maxlength: [120, 'Quest title must be at most 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description must be at most 500 characters'],
      default: '',
    },
    type: {
      type: String,
      enum: {
        values: QUEST_TYPES,
        message: 'Quest type must be daily, main, or boss',
      },
      required: [true, 'Quest type is required'],
    },
    difficulty: {
      type: String,
      enum: {
        values: QUEST_DIFFICULTIES,
        message: 'Difficulty must be E, D, C, B, A, or S',
      },
      required: [true, 'Quest difficulty is required'],
    },
    stat: {
      type: String,
      enum: {
        values: QUEST_STATS,
        message: 'Stat must be coding, knowledge, fitness, or discipline',
      },
      required: [true, 'Quest stat is required'],
    },
    xpReward: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: {
        values: QUEST_STATUSES,
        message: 'Status must be pending or done',
      },
      default: 'pending',
    },
    dueDate: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

questSchema.index({ userId: 1, status: 1, createdAt: -1 });

export function formatQuest(quest) {
  return {
    id: quest._id.toString(),
    userId: quest.userId.toString(),
    title: quest.title,
    description: quest.description ?? '',
    type: quest.type,
    difficulty: quest.difficulty,
    stat: quest.stat,
    xpReward: quest.xpReward,
    status: quest.status,
    dueDate: quest.dueDate ?? null,
    completedAt: quest.completedAt ?? null,
    createdAt: quest.createdAt,
    updatedAt: quest.updatedAt,
  };
}

export const Quest = mongoose.model('Quest', questSchema);
