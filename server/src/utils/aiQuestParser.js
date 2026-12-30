import {
  QUEST_DIFFICULTIES,
  QUEST_STATS,
  QUEST_TYPES,
  getXpForDifficulty,
} from '../constants/quests.js';
import { createHttpError } from './questInput.js';

export const MIN_GOAL_LENGTH = 3;
export const MAX_GOAL_LENGTH = 300;
export const MIN_AVAILABLE_MINUTES = 5;
export const MAX_AVAILABLE_MINUTES = 480;
export const MAX_AI_SUGGESTIONS = 5;

export const AI_QUEST_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    quests: {
      type: 'array',
      minItems: 1,
      maxItems: MAX_AI_SUGGESTIONS,
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          type: { type: 'string', enum: [...QUEST_TYPES] },
          difficulty: { type: 'string', enum: [...QUEST_DIFFICULTIES] },
          stat: { type: 'string', enum: [...QUEST_STATS] },
        },
        required: ['title', 'description', 'type', 'difficulty', 'stat'],
      },
    },
  },
  required: ['quests'],
};

/**
 * Validates user goal and available minutes input for AI quest generation.
 */
export function parseAiGenerateInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Invalid request payload');
  }

  const goal = typeof body.goal === 'string' ? body.goal.trim() : '';
  if (goal.length < MIN_GOAL_LENGTH || goal.length > MAX_GOAL_LENGTH) {
    throw createHttpError(
      400,
      `Goal must be between ${MIN_GOAL_LENGTH} and ${MAX_GOAL_LENGTH} characters`
    );
  }

  const rawMinutes = body.availableMinutes ?? body.minutes;
  const availableMinutes = Number(rawMinutes);
  if (
    !Number.isInteger(availableMinutes) ||
    availableMinutes < MIN_AVAILABLE_MINUTES ||
    availableMinutes > MAX_AVAILABLE_MINUTES
  ) {
    throw createHttpError(
      400,
      `Available time must be a whole number between ${MIN_AVAILABLE_MINUTES} and ${MAX_AVAILABLE_MINUTES} minutes`
    );
  }

  return { goal, availableMinutes };
}

/**
 * Builds a privacy-minimal prompt containing only goal, time, hunter level, and recent quest titles.
 */
export function buildAiQuestPrompt({
  goal,
  availableMinutes,
  level,
  recentQuestTitles = [],
}) {
  const safeLevel = Number.isInteger(level) && level >= 1 ? level : 1;
  const safeTitles = Array.isArray(recentQuestTitles)
    ? recentQuestTitles
        .filter((t) => typeof t === 'string' && t.trim())
        .map((t) => t.trim().slice(0, 120))
        .slice(0, 10)
    : [];

  return [
    'You are the System quest architect for an anime-style personal progress tracker.',
    'Generate between 1 and 5 concrete, actionable quests tailored to the user goal and time budget.',
    'Rules:',
    '- If the goal is broad or ambitious, break it down into small, sequential, realistic steps that fit inside the available minutes.',
    '- Return valid JSON matching the schema: { "quests": [ { "title", "description", "type", "difficulty", "stat" } ] }.',
    '- type must be one of: daily, main, boss (use boss sparingly for high-effort milestones).',
    '- difficulty must be one of: E, D, C, B, A, S (match difficulty to effort and hunter level).',
    '- stat must be one of: coding, knowledge, fitness, discipline.',
    '- Do not include XP values or user fields. Avoid duplicating recent quest titles.',
    `Hunter Level: ${safeLevel}`,
    `Available Time: ${availableMinutes} minutes`,
    `Goal: ${goal}`,
    `Recent Quest Titles: ${safeTitles.length > 0 ? safeTitles.join(' | ') : 'None'}`,
  ].join('\n');
}

function stripMarkdownFences(rawText) {
  const trimmed = rawText.trim();
  if (!trimmed.startsWith('```')) {
    return trimmed;
  }
  return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
}

/**
 * Parses and validates raw JSON from Gemini into at most 5 sanitized quest suggestions.
 */
export function parseAiQuestResponse(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw createHttpError(502, 'AI returned an empty response. Please try again.');
  }

  let parsed;
  try {
    parsed = JSON.parse(stripMarkdownFences(rawText));
  } catch {
    throw createHttpError(502, 'AI returned invalid JSON. Please try again.');
  }

  const rawList = Array.isArray(parsed) ? parsed : parsed?.quests;
  if (!Array.isArray(rawList) || rawList.length === 0) {
    throw createHttpError(502, 'AI returned no valid quest suggestions. Please try again.');
  }

  const capped = rawList.slice(0, MAX_AI_SUGGESTIONS);
  const suggestions = capped.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw createHttpError(502, 'AI response contained an invalid quest item.');
    }

    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const description =
      typeof item.description === 'string' ? item.description.trim() : '';
    const type = typeof item.type === 'string' ? item.type.trim().toLowerCase() : '';
    const difficulty =
      typeof item.difficulty === 'string' ? item.difficulty.trim().toUpperCase() : '';
    const stat = typeof item.stat === 'string' ? item.stat.trim().toLowerCase() : '';

    if (!title || title.length > 120) {
      throw createHttpError(502, 'AI returned a quest with an invalid title.');
    }
    if (description.length > 500) {
      throw createHttpError(502, 'AI returned a quest with an overly long description.');
    }
    if (!QUEST_TYPES.includes(type)) {
      throw createHttpError(502, 'AI returned a quest with an invalid type.');
    }
    if (!QUEST_DIFFICULTIES.includes(difficulty)) {
      throw createHttpError(502, 'AI returned a quest with an invalid difficulty.');
    }
    if (!QUEST_STATS.includes(stat)) {
      throw createHttpError(502, 'AI returned a quest with an invalid stat.');
    }

    return {
      title,
      description,
      type,
      difficulty,
      stat,
      xpReward: getXpForDifficulty(difficulty),
    };
  });

  return suggestions;
}
