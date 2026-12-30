import assert from 'node:assert/strict';
import test from 'node:test';
import { executeAtomicQuestCompletion } from '../src/services/completeQuestCore.js';
import {
  SKILL_TREE,
  applySkillCompletion,
  getDefaultSkillProgress,
  getUnlockedSkills,
  normalizeSkillTag,
} from '../src/utils/skills.js';

test('normalizes valid skill names and rejects invalid skill tags', () => {
  assert.deepEqual(SKILL_TREE, ['JavaScript', 'React', 'Node', 'Express', 'MongoDB']);
  assert.equal(normalizeSkillTag('javascript'), 'JavaScript');
  assert.equal(normalizeSkillTag('  react '), 'React');
  assert.equal(normalizeSkillTag('mongodb'), 'MongoDB');
  assert.equal(normalizeSkillTag(''), null);
  assert.equal(normalizeSkillTag(null), null);
  assert.equal(normalizeSkillTag('Python'), undefined);
});

test('5 completed quests in a skill unlock the next skill sequentially', () => {
  let progress = getDefaultSkillProgress();
  assert.deepEqual(getUnlockedSkills(progress), ['JavaScript']);

  for (let i = 0; i < 4; i += 1) {
    progress = applySkillCompletion(progress, 'JavaScript').skillProgress;
    assert.deepEqual(getUnlockedSkills(progress), ['JavaScript']);
  }

  const fifth = applySkillCompletion(progress, 'JavaScript');
  assert.equal(fifth.newlyUnlockedSkill, 'React');
  assert.deepEqual(fifth.unlockedSkills, ['JavaScript', 'React']);

  let full = fifth.skillProgress;
  for (let i = 0; i < 5; i += 1) {
    full = applySkillCompletion(full, 'React').skillProgress;
  }
  assert.deepEqual(getUnlockedSkills(full), ['JavaScript', 'React', 'Node']);
});

test('completing a skill-tagged quest increments user skillProgress atomically', async () => {
  const quests = Array.from({ length: 5 }, (_, idx) => ({
    _id: `q-${idx}`,
    userId: 'u1',
    title: `JS Quest ${idx + 1}`,
    type: 'main',
    difficulty: 'E',
    stat: 'coding',
    skill: 'JavaScript',
    xpReward: 15,
    status: 'pending',
    lastCompletedDayKey: null,
    isRecovery: false,
    completedAt: null,
  }));

  const users = [
    {
      _id: 'u1',
      level: 1,
      xp: 0,
      rank: 'E',
      timezone: 'UTC',
      stats: { coding: 0, knowledge: 0, fitness: 0, discipline: 0 },
      streak: { current: 0, longest: 0, lastCompletedDate: null, lastCompletedDayKey: null },
      bossesDefeated: 0,
      skillProgress: getDefaultSkillProgress(),
    },
  ];
  const xpLogs = [];

  const deps = {
    startSession: () => ({
      async withTransaction(fn) {
        await fn();
      },
      async endSession() {},
    }),
    QuestModel: {
      findOne(filter) {
        const target = quests.find(
          (q) => q._id === filter._id && q.userId === filter.userId
        );
        return { session: async () => target || null };
      },
      async findOneAndUpdate(filter, update) {
        const target = quests.find(
          (q) =>
            q._id === filter._id &&
            q.userId === filter.userId &&
            (filter.status === undefined || q.status === filter.status)
        );
        if (!target) return null;
        Object.assign(target, update.$set);
        return target;
      },
    },
    XpLogModel: {
      async create(docs) {
        xpLogs.push(...docs);
        return docs.map((d, i) => ({ _id: `l-${xpLogs.length + i}`, ...d }));
      },
    },
    UserModel: {
      findById(id) {
        return {
          async session() {
            const found = users.find((u) => u._id === id);
            return {
              ...found,
              async save() {
                Object.assign(found, {
                  level: this.level,
                  xp: this.xp,
                  rank: this.rank,
                  stats: this.stats,
                  skillProgress: this.skillProgress,
                });
                return found;
              },
            };
          },
        };
      },
    },
  };

  for (let i = 0; i < 5; i += 1) {
    await executeAtomicQuestCompletion(deps, { questId: `q-${i}`, userId: 'u1' });
  }

  assert.equal(users[0].skillProgress.JavaScript, 5);
  assert.deepEqual(getUnlockedSkills(users[0].skillProgress), ['JavaScript', 'React']);
});
