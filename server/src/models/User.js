import mongoose from 'mongoose';
import { getEffectiveStreak } from '../utils/streaks.js';

const statSchema = new mongoose.Schema(
  {
    coding: { type: Number, default: 0, min: 0 },
    knowledge: { type: Number, default: 0, min: 0 },
    fitness: { type: Number, default: 0, min: 0 },
    discipline: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const streakSchema = new mongoose.Schema(
  {
    current: { type: Number, default: 0, min: 0 },
    longest: { type: Number, default: 0, min: 0 },
    lastCompletedDate: { type: Date, default: null },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [24, 'Username must be at most 24 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    level: {
      type: Number,
      default: 1,
      min: 1,
    },
    xp: {
      type: Number,
      default: 0,
      min: 0,
    },
    rank: {
      type: String,
      enum: ['E', 'D', 'C', 'B', 'A', 'S'],
      default: 'E',
    },
    stats: {
      type: statSchema,
      default: () => ({}),
    },
    streak: {
      type: streakSchema,
      default: () => ({}),
    },
    bossesDefeated: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

export function formatUser(user) {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    level: user.level,
    xp: user.xp,
    xpToNextLevel: user.level * 100,
    rank: user.rank,
    stats: {
      coding: user.stats?.coding ?? 0,
      knowledge: user.stats?.knowledge ?? 0,
      fitness: user.stats?.fitness ?? 0,
      discipline: user.stats?.discipline ?? 0,
    },
    streak: getEffectiveStreak(user.streak),
    bossesDefeated: user.bossesDefeated ?? 0,
    createdAt: user.createdAt,
  };
}

export const User = mongoose.model('User', userSchema);
