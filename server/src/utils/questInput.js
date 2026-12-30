import {
  DEFAULT_BOSS_STRIKE_DAMAGE,
  QUEST_DIFFICULTIES,
  QUEST_STATS,
  QUEST_STATUSES,
  QUEST_TYPES,
  getDefaultBossHp,
  getXpForDifficulty,
} from '../constants/quests.js';
import { normalizeSkillTag } from './skills.js';

export function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function parseDueDate(rawDueDate) {
  if (rawDueDate === null || rawDueDate === '') {
    return null;
  }
  if (typeof rawDueDate !== 'string' && !(rawDueDate instanceof Date)) {
    throw createHttpError(400, 'Invalid due date');
  }
  const parsed = rawDueDate instanceof Date ? rawDueDate : new Date(rawDueDate);
  if (Number.isNaN(parsed.getTime())) {
    throw createHttpError(400, 'Invalid due date');
  }
  return parsed;
}

/**
 * Validates and normalizes quest creation or partial update payloads.
 * Always derives xpReward on the server from difficulty and ignores client XP/status/userId.
 */
export function parseQuestPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Invalid quest payload');
  }

  const data = {};

  if (!partial || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || title.length > 120) {
      throw createHttpError(400, 'Title must be between 1 and 120 characters');
    }
    data.title = title;
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string') {
      throw createHttpError(400, 'Description must be text');
    }
    const description = body.description.trim();
    if (description.length > 500) {
      throw createHttpError(400, 'Description must be at most 500 characters');
    }
    data.description = description;
  } else if (!partial) {
    data.description = '';
  }

  if (!partial || body.type !== undefined) {
    const type = typeof body.type === 'string' ? body.type.trim().toLowerCase() : '';
    if (!QUEST_TYPES.includes(type)) {
      throw createHttpError(400, 'Type must be daily, main, or boss');
    }
    data.type = type;
  }

  if (!partial || body.difficulty !== undefined) {
    const difficulty =
      typeof body.difficulty === 'string' ? body.difficulty.trim().toUpperCase() : '';
    if (!QUEST_DIFFICULTIES.includes(difficulty)) {
      throw createHttpError(400, 'Difficulty must be E, D, C, B, A, or S');
    }
    data.difficulty = difficulty;
    data.xpReward = getXpForDifficulty(difficulty);
  }

  if (!partial || body.stat !== undefined) {
    const stat = typeof body.stat === 'string' ? body.stat.trim().toLowerCase() : '';
    if (!QUEST_STATS.includes(stat)) {
      throw createHttpError(400, 'Stat must be coding, knowledge, fitness, or discipline');
    }
    data.stat = stat;
  }

  if (body.dueDate !== undefined) {
    data.dueDate = parseDueDate(body.dueDate);
  } else if (!partial) {
    data.dueDate = null;
  }

  if (body.skill !== undefined) {
    const normalizedSkill = normalizeSkillTag(body.skill);
    if (normalizedSkill === undefined) {
      throw createHttpError(
        400,
        'Skill must be JavaScript, React, Node, Express, or MongoDB'
      );
    }
    data.skill = normalizedSkill;
  } else if (!partial) {
    data.skill = null;
  }

  if (partial && Object.keys(data).length === 0) {
    throw createHttpError(400, 'Provide at least one quest field to update');
  }

  if (!partial && data.type === 'boss') {
    const bossMaxHp = getDefaultBossHp(data.difficulty);
    data.bossMaxHp = bossMaxHp;
    data.bossCurrentHp = bossMaxHp;
  }

  return data;
}

/**
 * Validates optional boss battle strike damage.
 */
export function parseBossStrikeInput(body = {}) {
  if (body?.damage === undefined) {
    return DEFAULT_BOSS_STRIKE_DAMAGE;
  }
  const damage = Number(body.damage);
  if (!Number.isInteger(damage) || damage < 1 || damage > 500) {
    throw createHttpError(400, 'Strike damage must be a whole number between 1 and 500');
  }
  return damage;
}

/**
 * Validates optional query filters for listing quests.
 */
export function parseQuestFilters(query = {}) {
  const filters = {};

  if (query.type !== undefined && query.type !== '') {
    const type = String(query.type).trim().toLowerCase();
    if (!QUEST_TYPES.includes(type)) {
      throw createHttpError(400, 'Filter type must be daily, main, or boss');
    }
    filters.type = type;
  }

  if (query.status !== undefined && query.status !== '') {
    const status = String(query.status).trim().toLowerCase();
    if (!QUEST_STATUSES.includes(status)) {
      throw createHttpError(400, 'Filter status must be pending or done');
    }
    filters.status = status;
  }

  return filters;
}
