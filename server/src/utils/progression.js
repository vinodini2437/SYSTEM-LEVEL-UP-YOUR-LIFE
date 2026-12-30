const RANK_THRESHOLDS = [
  { minLevel: 50, rank: 'S' },
  { minLevel: 35, rank: 'A' },
  { minLevel: 20, rank: 'B' },
  { minLevel: 10, rank: 'C' },
  { minLevel: 5, rank: 'D' },
  { minLevel: 1, rank: 'E' },
];

const STAT_KEYS = ['coding', 'knowledge', 'fitness', 'discipline'];

/**
 * Returns the XP required to advance from `level` to `level + 1`.
 */
export function getXpForNextLevel(level) {
  if (!Number.isInteger(level) || level < 1) {
    throw new Error('Level must be a positive integer');
  }
  return level * 100;
}

/**
 * Awards 1 coin per 5 XP earned from quests.
 */
export function getCoinsForQuestXp(xpReward) {
  if (!Number.isFinite(xpReward) || xpReward <= 0) {
    return 0;
  }
  return Math.floor(xpReward / 5);
}

/**
 * Maps hunter level to rank:
 * E: 1-4, D: 5-9, C: 10-19, B: 20-34, A: 35-49, S: 50+
 */
export function getRankForLevel(level) {
  if (!Number.isInteger(level) || level < 1) {
    throw new Error('Level must be a positive integer');
  }
  const match = RANK_THRESHOLDS.find((entry) => level >= entry.minLevel);
  return match ? match.rank : 'E';
}

/**
 * Applies quest XP gain and +1 stat point, carrying over extra XP across multiple level-ups.
 */
export function applyQuestProgress(userState, xpGain, statName) {
  if (!Number.isFinite(xpGain) || xpGain < 0) {
    throw new Error('xpGain must be a non-negative number');
  }
  if (!STAT_KEYS.includes(statName)) {
    throw new Error(`Invalid stat name: ${statName}`);
  }

  let nextLevel = Number.isInteger(userState?.level) && userState.level >= 1 ? userState.level : 1;
  let nextXp = Number.isFinite(userState?.xp) && userState.xp >= 0 ? userState.xp + xpGain : xpGain;

  while (nextXp >= getXpForNextLevel(nextLevel)) {
    nextXp -= getXpForNextLevel(nextLevel);
    nextLevel += 1;
  }

  const nextRank = getRankForLevel(nextLevel);
  const currentStats = userState?.stats || {};
  const nextStats = {
    coding: currentStats.coding ?? 0,
    knowledge: currentStats.knowledge ?? 0,
    fitness: currentStats.fitness ?? 0,
    discipline: currentStats.discipline ?? 0,
  };
  nextStats[statName] += 1;

  const previousLevel = Number.isInteger(userState?.level) && userState.level >= 1 ? userState.level : 1;

  return {
    level: nextLevel,
    xp: nextXp,
    rank: nextRank,
    stats: nextStats,
    levelsGained: nextLevel - previousLevel,
  };
}
