export const SKILL_TREE = Object.freeze([
  'JavaScript',
  'React',
  'Node',
  'Express',
  'MongoDB',
]);

export const SKILL_UNLOCK_THRESHOLD = 5;

export function getDefaultSkillProgress() {
  return {
    JavaScript: 0,
    React: 0,
    Node: 0,
    Express: 0,
    MongoDB: 0,
  };
}

/**
 * Matches a skill tag case-insensitively to its canonical Skill Tree name.
 */
export function normalizeSkillTag(rawSkill) {
  if (rawSkill === null || rawSkill === undefined || rawSkill === '') {
    return null;
  }
  if (typeof rawSkill !== 'string') {
    return undefined;
  }
  const needle = rawSkill.trim().toLowerCase();
  if (!needle) return null;
  return SKILL_TREE.find((skill) => skill.toLowerCase() === needle);
}

/**
 * Returns unlocked skills: JavaScript starts unlocked, and 5 completions in skill N unlock N+1.
 */
export function getUnlockedSkills(skillProgress = {}) {
  const unlocked = [SKILL_TREE[0]];
  for (let i = 1; i < SKILL_TREE.length; i += 1) {
    const prevSkill = SKILL_TREE[i - 1];
    const prevCount = Number(skillProgress?.[prevSkill] ?? 0);
    if (prevCount >= SKILL_UNLOCK_THRESHOLD) {
      unlocked.push(SKILL_TREE[i]);
    } else {
      break;
    }
  }
  return unlocked;
}

export function formatSkillTree(skillProgress = {}) {
  const unlocked = new Set(getUnlockedSkills(skillProgress));
  return SKILL_TREE.map((skill, index) => {
    const completedCount = Number(skillProgress?.[skill] ?? 0);
    return {
      skill,
      order: index + 1,
      completedCount,
      requiredForNext: SKILL_UNLOCK_THRESHOLD,
      unlocked: unlocked.has(skill),
      mastered: completedCount >= SKILL_UNLOCK_THRESHOLD,
    };
  });
}

/**
 * Increments a skill completion count and returns updated progress and any newly unlocked skill.
 */
export function applySkillCompletion(skillProgress, skillTag) {
  const canonical = normalizeSkillTag(skillTag);
  if (!canonical) {
    const current = { ...getDefaultSkillProgress(), ...(skillProgress || {}) };
    return {
      skillProgress: current,
      unlockedSkills: getUnlockedSkills(current),
      newlyUnlockedSkill: null,
    };
  }

  const prevUnlocked = new Set(getUnlockedSkills(skillProgress));
  const nextProgress = {
    ...getDefaultSkillProgress(),
    ...(skillProgress?.toObject ? skillProgress.toObject() : skillProgress || {}),
  };
  nextProgress[canonical] = (Number(nextProgress[canonical]) || 0) + 1;

  const nextUnlocked = getUnlockedSkills(nextProgress);
  const newlyUnlockedSkill =
    nextUnlocked.find((skill) => !prevUnlocked.has(skill)) || null;

  return {
    skillProgress: nextProgress,
    unlockedSkills: nextUnlocked,
    newlyUnlockedSkill,
  };
}
