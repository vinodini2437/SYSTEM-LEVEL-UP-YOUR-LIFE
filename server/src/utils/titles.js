export const TITLE_DEFINITIONS = Object.freeze([
  {
    id: 'First Step',
    requirement: 'Complete 1 quest',
    isEligible: (user) => (user?.completedQuestCount ?? 0) >= 1,
  },
  {
    id: 'Consistent',
    requirement: 'Reach a 7-day streak',
    isEligible: (user) =>
      Math.max(user?.streak?.current ?? 0, user?.streak?.longest ?? 0) >= 7,
  },
  {
    id: 'Boss Slayer',
    requirement: 'Defeat 1 boss quest',
    isEligible: (user) => (user?.bossesDefeated ?? 0) >= 1,
  },
  {
    id: 'Scholar',
    requirement: 'Complete 50 quests',
    isEligible: (user) => (user?.completedQuestCount ?? 0) >= 50,
  },
]);

export const VALID_TITLE_IDS = Object.freeze(TITLE_DEFINITIONS.map((t) => t.id));

export function computeUnlockedTitles(user) {
  const existing = new Set(Array.isArray(user?.unlockedTitles) ? user.unlockedTitles : []);
  for (const def of TITLE_DEFINITIONS) {
    if (def.isEligible(user)) {
      existing.add(def.id);
    }
  }
  return VALID_TITLE_IDS.filter((id) => existing.has(id));
}

export function formatTitleCatalog(user) {
  const unlockedSet = new Set(computeUnlockedTitles(user));
  const equipped = user?.equippedTitle || null;
  return TITLE_DEFINITIONS.map((def) => ({
    id: def.id,
    requirement: def.requirement,
    unlocked: unlockedSet.has(def.id),
    equipped: equipped === def.id,
  }));
}
