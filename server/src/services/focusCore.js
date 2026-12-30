import { getRankForLevel, getXpForNextLevel } from '../utils/progression.js';
import { createHttpError } from '../utils/questInput.js';
import { getDateKeyInTimeZone, normalizeTimeZone } from '../utils/timezone.js';

export const FOCUS_DURATIONS = Object.freeze([25, 50]);
export const DAILY_FOCUS_XP_CAP = 100;

export function parseFocusStartInput(body) {
  const durationMinutes = Number(body?.durationMinutes);
  if (!FOCUS_DURATIONS.includes(durationMinutes)) {
    throw createHttpError(400, 'Focus duration must be 25 or 50 minutes');
  }
  return { durationMinutes };
}

function applyFocusXpOnly(userState, xpGain) {
  let nextLevel =
    Number.isInteger(userState?.level) && userState.level >= 1 ? userState.level : 1;
  let nextXp =
    Number.isFinite(userState?.xp) && userState.xp >= 0 ? userState.xp + xpGain : xpGain;

  while (nextXp >= getXpForNextLevel(nextLevel)) {
    nextXp -= getXpForNextLevel(nextLevel);
    nextLevel += 1;
  }

  return {
    level: nextLevel,
    xp: nextXp,
    rank: getRankForLevel(nextLevel),
    levelsGained: nextLevel - (userState?.level || 1),
  };
}

export async function getDailyFocusXpEarned(
  FocusSessionModel,
  { userId, dayKey, session = null }
) {
  const query = FocusSessionModel.find({
    userId,
    dayKey,
    status: 'completed',
  });
  const docs = session && typeof query.session === 'function' ? await query.session(session) : await query;
  return docs.reduce((sum, item) => sum + (Number(item.xpAwarded) || 0), 0);
}

export async function executeStartFocusSession(
  { FocusSessionModel, UserModel },
  { userId, durationMinutes, now = new Date() }
) {
  const existing = await FocusSessionModel.findOne({ userId, status: 'active' });
  if (existing) {
    throw createHttpError(409, 'A Focus Dungeon session is already active');
  }

  const user = await UserModel.findById(userId).select('timezone');
  if (!user) {
    throw createHttpError(404, 'User not found');
  }

  const timeZone = normalizeTimeZone(user.timezone);
  const startDate = now instanceof Date ? now : new Date(now);
  const todayKey = getDateKeyInTimeZone(startDate, timeZone);

  const dailyEarned = await getDailyFocusXpEarned(FocusSessionModel, {
    userId,
    dayKey: todayKey,
  });
  if (dailyEarned >= DAILY_FOCUS_XP_CAP) {
    throw createHttpError(
      409,
      `Daily Focus Dungeon limit (${DAILY_FOCUS_XP_CAP} XP) reached for today`
    );
  }

  const endsAt = new Date(startDate.getTime() + durationMinutes * 60_000);
  const created = await FocusSessionModel.create({
    userId,
    durationMinutes,
    startedAt: startDate,
    endsAt,
    status: 'active',
    dayKey: todayKey,
    xpAwarded: 0,
  });

  return {
    session: created,
    dailyFocusXpEarned: dailyEarned,
    dailyFocusXpCap: DAILY_FOCUS_XP_CAP,
  };
}

export async function executeCompleteFocusSession(
  { startSession, FocusSessionModel, XpLogModel, UserModel },
  { userId, now = new Date() }
) {
  const dbSession = await startSession();
  let result = null;

  try {
    await dbSession.withTransaction(async () => {
      const active = await FocusSessionModel.findOne({
        userId,
        status: 'active',
      }).session(dbSession);

      if (!active) {
        throw createHttpError(404, 'No active Focus Dungeon session found');
      }

      const completionDate = now instanceof Date ? now : new Date(now);
      const requiredMs = active.durationMinutes * 60_000;
      const elapsedMs = completionDate.getTime() - new Date(active.startedAt).getTime();

      if (elapsedMs < requiredMs) {
        const remainingSeconds = Math.ceil((requiredMs - elapsedMs) / 1000);
        throw createHttpError(
          400,
          `Focus timer has ${remainingSeconds}s remaining before completion`
        );
      }

      const user = await UserModel.findById(userId).session(dbSession);
      if (!user) {
        throw createHttpError(404, 'User not found');
      }

      const timeZone = normalizeTimeZone(user.timezone);
      const todayKey = getDateKeyInTimeZone(completionDate, timeZone);
      const dailyEarned = await getDailyFocusXpEarned(FocusSessionModel, {
        userId,
        dayKey: todayKey,
        session: dbSession,
      });

      const xpAwarded = Math.max(
        0,
        Math.min(active.durationMinutes, DAILY_FOCUS_XP_CAP - dailyEarned)
      );

      const completedSession = await FocusSessionModel.findOneAndUpdate(
        { _id: active._id, userId, status: 'active' },
        {
          $set: {
            status: 'completed',
            completedAt: completionDate,
            dayKey: todayKey,
            xpAwarded,
          },
        },
        { new: true, session: dbSession }
      );

      if (!completedSession) {
        throw createHttpError(409, 'Focus session was already finalized');
      }

      const previousLevel = user.level;
      let levelsGained = 0;

      if (xpAwarded > 0) {
        const progressed = applyFocusXpOnly(user, xpAwarded);
        user.level = progressed.level;
        user.xp = progressed.xp;
        user.rank = progressed.rank;
        levelsGained = progressed.levelsGained;
        await user.save({ session: dbSession });

        await XpLogModel.create(
          [
            {
              userId,
              questId: completedSession._id,
              amount: xpAwarded,
              rewardDayKey: `focus-${completedSession._id.toString()}`,
              questType: 'focus',
              createdAt: completionDate,
            },
          ],
          { session: dbSession }
        );
      }

      result = {
        focusSession: completedSession,
        user,
        xpAwarded,
        previousLevel,
        levelsGained,
        dailyFocusXpEarned: dailyEarned + xpAwarded,
        dailyFocusXpCap: DAILY_FOCUS_XP_CAP,
      };
    });
  } finally {
    await dbSession.endSession();
  }

  return result;
}
