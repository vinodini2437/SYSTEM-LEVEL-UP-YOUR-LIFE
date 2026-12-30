import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { XpLog } from '../models/XpLog.js';
import {
  buildWeeklyReportMetrics,
  generateWeeklyAdviceWithClient,
} from '../services/weeklyReportCore.js';
import { createHttpError } from '../utils/questInput.js';

function isPlaceholderApiKey(key) {
  return !key || !key.trim() || key.trim() === 'your_gemini_api_key_here';
}

async function getOptionalAiAdvice(metrics, level) {
  if (isPlaceholderApiKey(env.geminiApiKey)) {
    return { advice: null, adviceStatus: 'unavailable' };
  }
  try {
    const { GoogleGenAI } = await import('@google/genai');
    const aiClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
    return await generateWeeklyAdviceWithClient({
      aiClient,
      model: env.geminiModel,
      metrics,
      level,
    });
  } catch {
    return { advice: null, adviceStatus: 'unavailable' };
  }
}

export async function getWeeklyReport(req, res, next) {
  try {
    const eightDaysAgo = new Date(Date.now() - 8 * 86_400_000);
    const [user, recentLogs] = await Promise.all([
      User.findById(req.userId),
      XpLog.find({
        userId: req.userId,
        createdAt: { $gte: eightDaysAgo },
      })
        .sort({ createdAt: -1 })
        .populate('questId', 'type stat'),
    ]);

    if (!user) {
      throw createHttpError(404, 'User not found');
    }

    const metrics = buildWeeklyReportMetrics({ user, recentLogs });
    const { advice, adviceStatus } = await getOptionalAiAdvice(metrics, user.level);

    return res.status(200).json({
      report: {
        ...metrics,
        advice,
        adviceStatus,
      },
    });
  } catch (err) {
    return next(err);
  }
}
