import mongoose from 'mongoose';

const focusSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    durationMinutes: {
      type: Number,
      enum: [25, 50],
      required: true,
    },
    startedAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      required: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'cancelled'],
      default: 'active',
    },
    dayKey: {
      type: String,
      required: true,
    },
    xpAwarded: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

focusSessionSchema.index(
  { userId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active' },
  }
);
focusSessionSchema.index({ userId: 1, dayKey: 1, status: 1 });

export function formatFocusSession(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    durationMinutes: doc.durationMinutes,
    startedAt: doc.startedAt,
    endsAt: doc.endsAt,
    completedAt: doc.completedAt ?? null,
    status: doc.status,
    dayKey: doc.dayKey,
    xpAwarded: doc.xpAwarded ?? 0,
  };
}

export const FocusSession = mongoose.model('FocusSession', focusSessionSchema);
