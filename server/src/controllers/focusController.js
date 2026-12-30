import mongoose from 'mongoose';
import { FocusSession, formatFocusSession } from '../models/FocusSession.js';
import { User, formatUser } from '../models/User.js';
import { XpLog } from '../models/XpLog.js';
import {
  DAILY_FOCUS_XP_CAP,
  executeCompleteFocusSession,
  executeStartFocusSession,
  getDailyFocusXpEarned,
  parseFocusStartInput,
} from '../services/focusCore.js';
import { createHttpError } from '../utils/questInput.js';
import { getDateKeyInTimeZone, normalizeTimeZone } from '../utils/timezone.js';

export async function getActiveFocus(req, res, next) {
  try {
    const user = await User.findById(req.userId).select('timezone');
    if (!user) {
      throw createHttpError(404, 'User not found');
    }

    const timeZone = normalizeTimeZone(user.timezone);
    const todayKey = getDateKeyInTimeZone(new Date(), timeZone);

    const [active, dailyEarned] = await Promise.all([
      FocusSession.findOne({ userId: req.userId, status: 'active' }),
      getDailyFocusXpEarned(FocusSession, { userId: req.userId, dayKey: todayKey }),
    ]);

    return res.status(200).json({
      activeSession: formatFocusSession(active),
      dailyFocusXpEarned: dailyEarned,
      dailyFocusXpCap: DAILY_FOCUS_XP_CAP,
      serverNow: new Date().toISOString(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function startFocus(req, res, next) {
  try {
    const { durationMinutes } = parseFocusStartInput(req.body);

    const result = await executeStartFocusSession(
      { FocusSessionModel: FocusSession, UserModel: User },
      { userId: req.userId, durationMinutes }
    );

    return res.status(201).json({
      activeSession: formatFocusSession(result.session),
      dailyFocusXpEarned: result.dailyFocusXpEarned,
      dailyFocusXpCap: result.dailyFocusXpCap,
      serverNow: new Date().toISOString(),
    });
  } catch (err) {
    if (err?.code === 11000) {
      return next(createHttpError(409, 'A Focus Dungeon session is already active'));
    }
    return next(err);
  }
}

export async function completeFocus(req, res, next) {
  try {
    const result = await executeCompleteFocusSession(
      {
        startSession: () => mongoose.startSession(),
        FocusSessionModel: FocusSession,
        XpLogModel: XpLog,
        UserModel: User,
      },
      { userId: req.userId }
    );

    return res.status(200).json({
      completedSession: formatFocusSession(result.focusSession),
      user: formatUser(result.user),
      xpAwarded: result.xpAwarded,
      previousLevel: result.previousLevel,
      levelsGained: result.levelsGained,
      leveledUp: result.levelsGained > 0,
      dailyFocusXpEarned: result.dailyFocusXpEarned,
      dailyFocusXpCap: result.dailyFocusXpCap,
    });
  } catch (err) {
    return next(err);
  }
}

export async function cancelFocus(req, res, next) {
  try {
    const cancelled = await FocusSession.findOneAndUpdate(
      { userId: req.userId, status: 'active' },
      { $set: { status: 'cancelled' } },
      { new: true }
    );
    if (!cancelled) {
      throw createHttpError(404, 'No active Focus Dungeon session found');
    }

    return res.status(200).json({
      message: 'Focus session abandoned',
      session: formatFocusSession(cancelled),
    });
  } catch (err) {
    return next(err);
  }
}
