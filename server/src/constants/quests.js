export const QUEST_TYPES = Object.freeze(['daily', 'main', 'boss']);

export const QUEST_DIFFICULTIES = Object.freeze(['E', 'D', 'C', 'B', 'A', 'S']);

export const QUEST_STATS = Object.freeze(['coding', 'knowledge', 'fitness', 'discipline']);

export const QUEST_STATUSES = Object.freeze(['pending', 'done']);

export const DIFFICULTY_XP = Object.freeze({
  E: 15,
  D: 25,
  C: 40,
  B: 70,
  A: 150,
  S: 300,
});

export const BOSS_HP_BY_DIFFICULTY = Object.freeze({
  E: 100,
  D: 100,
  C: 100,
  B: 150,
  A: 200,
  S: 300,
});

export const DEFAULT_BOSS_STRIKE_DAMAGE = 25;

/**
 * Returns the authoritative server-side XP reward for a quest difficulty.
 */
export function getXpForDifficulty(difficulty) {
  return DIFFICULTY_XP[difficulty] ?? null;
}

/**
 * Returns the default boss battle HP for a given difficulty rank.
 */
export function getDefaultBossHp(difficulty) {
  return BOSS_HP_BY_DIFFICULTY[difficulty] ?? 100;
}
