import { Quest } from '../models/Quest.js';
import { User } from '../models/User.js';
import { generateQuestSuggestionsForUser } from '../services/aiQuestService.js';
import { parseAiGenerateInput } from '../utils/aiQuestParser.js';
import { createHttpError } from '../utils/questInput.js';

export async function generateQuests(req, res, next) {
  try {
    const { goal, availableMinutes } = parseAiGenerateInput(req.body);

    const [user, recentQuests] = await Promise.all([
      User.findById(req.userId).select('level'),
      Quest.find({ userId: req.userId })
        .sort({ createdAt: -1 })
        .limit(10)
        .select('title -_id'),
    ]);

    if (!user) {
      throw createHttpError(404, 'User not found');
    }

    const recentQuestTitles = recentQuests.map((q) => q.title);
    const result = await generateQuestSuggestionsForUser({
      goal,
      availableMinutes,
      level: user.level,
      recentQuestTitles,
    });

    return res.status(200).json({
      suggestions: result.suggestions,
      model: result.model,
    });
  } catch (err) {
    return next(err);
  }
}
