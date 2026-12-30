import mongoose from 'mongoose';

const guildQuestClaimSchema = new mongoose.Schema(
  {
    guildQuestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GuildQuest',
      required: true,
    },
    guildId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Guild',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    xpAwarded: {
      type: Number,
      required: true,
      min: 0,
    },
    claimedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false }
);

guildQuestClaimSchema.index({ guildQuestId: 1, userId: 1 }, { unique: true });

export const GuildQuestClaim = mongoose.model('GuildQuestClaim', guildQuestClaimSchema);
