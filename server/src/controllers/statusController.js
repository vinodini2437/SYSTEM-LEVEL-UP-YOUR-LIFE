import { User, formatUser } from '../models/User.js';
import { XpLog, formatXpLog } from '../models/XpLog.js';
import { createHttpError } from '../utils/questInput.js';
import { canChangeRestDay } from '../utils/streaks.js';
import { VALID_TITLE_IDS, computeUnlockedTitles } from '../utils/titles.js';
import { isValidTimeZone } from '../utils/timezone.js';

const RECENT_LOG_LIMIT = 20;

export async function getStatus(req, res, next) {
  try {
    const [user, logs] = await Promise.all([
      User.findById(req.userId),
      XpLog.find({ userId: req.userId })
        .sort({ createdAt: -1 })
        .limit(RECENT_LOG_LIMIT)
        .populate('questId', 'title type difficulty stat'),
    ]);

    if (!user) {
      throw createHttpError(404, 'User not found');
    }

    return res.status(200).json({
      user: formatUser(user),
      recentXpLogs: logs.map(formatXpLog),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateStatusSettings(req, res, next) {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      throw createHttpError(404, 'User not found');
    }

    const { timezone, restDay } = req.body || {};
    let updated = false;

    if (timezone !== undefined) {
      if (!isValidTimeZone(timezone)) {
        throw createHttpError(400, 'Invalid IANA timezone');
      }
      user.timezone = timezone.trim();
      updated = true;
    }

    if (restDay !== undefined) {
      const nextRestDay = restDay === null || restDay === '' ? null : Number(restDay);
      if (
        nextRestDay !== null &&
        (!Number.isInteger(nextRestDay) || nextRestDay < 0 || nextRestDay > 6)
      ) {
        throw createHttpError(400, 'Rest day must be between 0 (Sunday) and 6 (Saturday)');
      }

      const currentRestDay = user.streak?.restDay ?? null;
      if (nextRestDay !== currentRestDay) {
        if (currentRestDay !== null && !canChangeRestDay(user.streak)) {
          throw createHttpError(
            429,
            'Weekly rest day can only be changed once every 7 days'
          );
        }
        user.streak = {
          ...(user.streak?.toObject ? user.streak.toObject() : user.streak || {}),
          restDay: nextRestDay,
          restDayUpdatedAt: new Date(),
        };
        updated = true;
      }
    }

    if (!updated) {
      throw createHttpError(400, 'Provide timezone or restDay to update');
    }

    await user.save();
    return res.status(200).json({
      user: formatUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function equipTitle(req, res, next) {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      throw createHttpError(404, 'User not found');
    }

    const rawTitle = req.body?.title;
    const title =
      rawTitle === null || rawTitle === undefined || rawTitle === ''
        ? null
        : typeof rawTitle === 'string'
          ? rawTitle.trim()
          : '';

    if (title !== null && !VALID_TITLE_IDS.includes(title)) {
      throw createHttpError(400, 'Unknown title');
    }

    const unlocked = computeUnlockedTitles(user);
    user.unlockedTitles = unlocked;

    if (title !== null && !unlocked.includes(title)) {
      throw createHttpError(403, `Title "${title}" is still locked`);
    }

    user.equippedTitle = title;
    await user.save();

    return res.status(200).json({
      user: formatUser(user),
    });
  } catch (err) {
    return next(err);
  }
}
