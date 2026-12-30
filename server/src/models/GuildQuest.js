import mongoose from 'mongoose';
import { QUEST_DIFFICULTIES, QUEST_STATS } from '../constants/quests.js';

const guildQuestSchema = new mongoose.Schema(
  {
    guildId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Guild',
      required: true,
      index: true,
    },
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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
    difficulty: {
      type: String,
      enum: QUEST_DIFFICULTIES,
      required: true,
    },
    stat: {
      type: String,
      enum: QUEST_STATS,
      required: true,
    },
    xpReward: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { timestamps: true }
);

guildQuestSchema.index({ guildId: 1, createdAt: -1 });

export function formatGuildQuest(quest, claimedByMe = false, claimCount = 0) {
  return {
    id: quest._id.toString(),
    guildId: quest.guildId.toString(),
    creatorId: quest.creatorId.toString(),
    title: quest.title,
    description: quest.description ?? '',
    difficulty: quest.difficulty,
    stat: quest.stat,
    xpReward: quest.xpReward,
    claimedByMe,
    claimCount,
    createdAt: quest.createdAt,
  };
}

export const GuildQuest = mongoose.model('GuildQuest', guildQuestSchema);
