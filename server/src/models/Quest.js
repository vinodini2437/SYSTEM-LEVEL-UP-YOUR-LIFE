import mongoose from 'mongoose';
import {
  QUEST_DIFFICULTIES,
  QUEST_STATS,
  QUEST_STATUSES,
  QUEST_TYPES,
  getDefaultBossHp,
} from '../constants/quests.js';
import { SKILL_TREE } from '../utils/skills.js';
import { getDateKeyInTimeZone, normalizeTimeZone } from '../utils/timezone.js';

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
    bossMaxHp: {
      type: Number,
      default: null,
      min: 1,
    },
    bossCurrentHp: {
      type: Number,
      default: null,
      min: 0,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    lastCompletedDayKey: {
      type: String,
      default: null,
    },
    isRecovery: {
      type: Boolean,
      default: false,
    },
    weekKey: {
      type: String,
      default: null,
    },
    skill: {
      type: String,
      enum: {
        values: [...SKILL_TREE, null],
        message: 'Invalid skill tag',
      },
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

questSchema.index({ userId: 1, status: 1, createdAt: -1 });

export function resolveEffectiveQuestStatus(quest, todayKey) {
  if (quest.type === 'daily' && !quest.isRecovery) {
    return quest.lastCompletedDayKey === todayKey ? 'done' : 'pending';
  }
  return quest.status;
}

export function formatQuest(quest, timeZone = 'UTC') {
  const safeTz = normalizeTimeZone(timeZone);
  const todayKey = getDateKeyInTimeZone(new Date(), safeTz);
  const effectiveStatus = resolveEffectiveQuestStatus(quest, todayKey);
  const isBoss = quest.type === 'boss';
  const maxHp = isBoss ? quest.bossMaxHp ?? getDefaultBossHp(quest.difficulty) : null;
  const currentHp = isBoss
    ? effectiveStatus === 'done'
      ? 0
      : quest.bossCurrentHp ?? maxHp
    : null;

  return {
    id: quest._id.toString(),
    userId: quest.userId.toString(),
    title: quest.title,
    description: quest.description ?? '',
    type: quest.type,
    difficulty: quest.difficulty,
    stat: quest.stat,
    xpReward: quest.xpReward,
    status: effectiveStatus,
    dueDate: quest.dueDate ?? null,
    bossMaxHp: maxHp,
    bossCurrentHp: currentHp,
    isRecovery: Boolean(quest.isRecovery),
    weekKey: quest.weekKey ?? null,
    skill: quest.skill ?? null,
    lastCompletedDayKey: quest.lastCompletedDayKey ?? null,
    completedAt: effectiveStatus === 'done' ? quest.completedAt ?? null : null,
    createdAt: quest.createdAt,
    updatedAt: quest.updatedAt,
  };
}

export const Quest = mongoose.model('Quest', questSchema);
