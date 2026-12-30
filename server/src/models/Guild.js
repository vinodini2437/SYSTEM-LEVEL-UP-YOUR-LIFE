import crypto from 'node:crypto';
import mongoose from 'mongoose';

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateInviteCode(length = 8) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return out;
}

const guildMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['creator', 'member'],
      default: 'member',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const guildSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Guild name is required'],
      trim: true,
      minlength: [3, 'Guild name must be at least 3 characters'],
      maxlength: [60, 'Guild name must be at most 60 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [240, 'Guild description must be at most 240 characters'],
      default: '',
    },
    inviteCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: {
      type: [guildMemberSchema],
      default: [],
    },
  },
  { timestamps: true }
);

guildSchema.index({ 'members.userId': 1 });

export function formatGuild(guild, currentUserId) {
  const creatorIdStr = guild.creatorId.toString();
  const members = (guild.members || []).map((m) => {
    const populatedUser =
      m.userId && typeof m.userId === 'object' && '_id' in m.userId ? m.userId : null;
    const memberId = populatedUser ? populatedUser._id.toString() : m.userId.toString();
    return {
      userId: memberId,
      username: populatedUser?.username ?? 'Hunter',
      level: populatedUser?.level ?? 1,
      rank: populatedUser?.rank ?? 'E',
      role: m.role,
      joinedAt: m.joinedAt,
    };
  });

  return {
    id: guild._id.toString(),
    name: guild.name,
    description: guild.description ?? '',
    inviteCode: guild.inviteCode,
    creatorId: creatorIdStr,
    isCreator: currentUserId ? creatorIdStr === currentUserId.toString() : false,
    memberCount: members.length,
    maxMembers: 10,
    members,
    createdAt: guild.createdAt,
  };
}

export const Guild = mongoose.model('Guild', guildSchema);
