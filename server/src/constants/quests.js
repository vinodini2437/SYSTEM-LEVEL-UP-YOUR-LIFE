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

/**
 * Returns the authoritative server-side XP reward for a quest difficulty.
 */
export function getXpForDifficulty(difficulty) {
  return DIFFICULTY_XP[difficulty] ?? null;
}
