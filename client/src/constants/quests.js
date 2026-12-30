export const QUEST_TYPES = [
  { value: 'daily', label: 'Daily' },
  { value: 'main', label: 'Main' },
  { value: 'boss', label: 'Boss' },
];

export const QUEST_STATUSES = [
  { value: 'pending', label: 'Pending' },
  { value: 'done', label: 'Done' },
];

export const DIFFICULTY_XP = {
  E: 15,
  D: 25,
  C: 40,
  B: 70,
  A: 150,
  S: 300,
};

export const QUEST_DIFFICULTIES = Object.entries(DIFFICULTY_XP).map(([rank, xp]) => ({
  value: rank,
  xp,
}));

export const QUEST_STATS = [
  { value: 'coding', label: 'Coding' },
  { value: 'knowledge', label: 'Knowledge' },
  { value: 'fitness', label: 'Fitness' },
  { value: 'discipline', label: 'Discipline' },
];

export const SKILL_TREE = ['JavaScript', 'React', 'Node', 'Express', 'MongoDB'];

export const SKILL_UNLOCK_THRESHOLD = 5;
