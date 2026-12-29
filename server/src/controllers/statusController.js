import { User, formatUser } from '../models/User.js';
import { XpLog, formatXpLog } from '../models/XpLog.js';
import { createHttpError } from '../utils/questInput.js';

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
