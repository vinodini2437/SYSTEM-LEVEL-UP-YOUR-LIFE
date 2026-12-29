import assert from 'node:assert/strict';
import test from 'node:test';
import { DIFFICULTY_XP, getXpForDifficulty } from '../src/constants/quests.js';
import { parseQuestFilters, parseQuestPayload } from '../src/utils/questInput.js';

test('server maps each difficulty rank to the exact XP reward', () => {
  assert.deepEqual(DIFFICULTY_XP, {
    E: 15,
    D: 25,
    C: 40,
    B: 70,
    A: 150,
    S: 300,
  });

  for (const [difficulty, expectedXp] of Object.entries(DIFFICULTY_XP)) {
    assert.equal(getXpForDifficulty(difficulty), expectedXp);
  }
  assert.equal(getXpForDifficulty('X'), null);
});

test('create payload ignores client-supplied xpReward, status, completedAt, and userId', () => {
  const parsed = parseQuestPayload({
    title: '  Solve 3 dynamic programming problems  ',
    description: '  Focus on memoization  ',
    type: 'BOSS',
    difficulty: 's',
    stat: 'CODING',
    xpReward: 999999,
    xp: 5000,
    status: 'done',
    completedAt: '2026-01-01T00:00:00.000Z',
    userId: '000000000000000000000001',
    dueDate: '2026-12-31',
  });

  assert.equal(parsed.title, 'Solve 3 dynamic programming problems');
  assert.equal(parsed.description, 'Focus on memoization');
  assert.equal(parsed.type, 'boss');
  assert.equal(parsed.difficulty, 'S');
  assert.equal(parsed.stat, 'coding');
  assert.equal(parsed.xpReward, 300);
  assert.equal('status' in parsed, false);
  assert.equal('completedAt' in parsed, false);
  assert.equal('userId' in parsed, false);
  assert.equal('xp' in parsed, false);
  assert.ok(parsed.dueDate instanceof Date);
});

test('partial edit recalculates xpReward when difficulty changes and rejects empty edits', () => {
  const updated = parseQuestPayload(
    { difficulty: 'B', xpReward: 999 },
    { partial: true }
  );
  assert.deepEqual(updated, { difficulty: 'B', xpReward: 70 });

  assert.throws(() => parseQuestPayload({}, { partial: true }), {
    statusCode: 400,
  });
});

test('rejects invalid quest fields and invalid query filters', () => {
  assert.throws(
    () =>
      parseQuestPayload({
        title: '   ',
        type: 'daily',
        difficulty: 'E',
        stat: 'coding',
      }),
    { statusCode: 400 }
  );

  assert.throws(
    () =>
      parseQuestPayload({
        title: 'Valid title',
        type: 'side',
        difficulty: 'E',
        stat: 'coding',
      }),
    { statusCode: 400 }
  );

  assert.throws(
    () =>
      parseQuestPayload({
        title: 'Valid title',
        type: 'main',
        difficulty: 'SSS',
        stat: 'coding',
      }),
    { statusCode: 400 }
  );

  assert.throws(
    () =>
      parseQuestPayload({
        title: 'Valid title',
        type: 'main',
        difficulty: 'A',
        stat: 'luck',
      }),
    { statusCode: 400 }
  );

  assert.throws(
    () =>
      parseQuestPayload({
        title: 'Valid title',
        type: 'main',
        difficulty: 'A',
        stat: 'fitness',
        dueDate: 'not-a-date',
      }),
    { statusCode: 400 }
  );

  assert.deepEqual(parseQuestFilters({ type: 'daily', status: 'pending' }), {
    type: 'daily',
    status: 'pending',
  });
  assert.throws(() => parseQuestFilters({ type: 'invalid' }), { statusCode: 400 });
  assert.throws(() => parseQuestFilters({ status: 'archived' }), { statusCode: 400 });
});
