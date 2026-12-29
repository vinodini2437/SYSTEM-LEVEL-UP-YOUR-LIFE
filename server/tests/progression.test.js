import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyQuestProgress,
  getRankForLevel,
  getXpForNextLevel,
} from '../src/utils/progression.js';

test('calculates XP threshold as 100 x current level', () => {
  assert.equal(getXpForNextLevel(1), 100);
  assert.equal(getXpForNextLevel(5), 500);
  assert.equal(getXpForNextLevel(20), 2000);
});

test('maps rank boundaries accurately from E to S', () => {
  const cases = [
    [1, 'E'],
    [4, 'E'],
    [5, 'D'],
    [9, 'D'],
    [10, 'C'],
    [19, 'C'],
    [20, 'B'],
    [34, 'B'],
    [35, 'A'],
    [49, 'A'],
    [50, 'S'],
    [75, 'S'],
  ];

  for (const [level, expectedRank] of cases) {
    assert.equal(getRankForLevel(level), expectedRank);
  }
});

test('carries over extra XP across single and multiple level-ups and increments stat by 1', () => {
  const singleCarry = applyQuestProgress(
    {
      level: 1,
      xp: 80,
      stats: { coding: 2, knowledge: 1, fitness: 0, discipline: 0 },
    },
    40,
    'coding'
  );

  assert.equal(singleCarry.level, 2);
  assert.equal(singleCarry.xp, 20);
  assert.equal(singleCarry.rank, 'E');
  assert.equal(singleCarry.levelsGained, 1);
  assert.deepEqual(singleCarry.stats, {
    coding: 3,
    knowledge: 1,
    fitness: 0,
    discipline: 0,
  });

  // Level 1 (0 XP) + 300 XP: 100 (L1->L2) + 200 (L2->L3) = Level 3, 0 XP
  const multiExact = applyQuestProgress({ level: 1, xp: 0, stats: {} }, 300, 'fitness');
  assert.equal(multiExact.level, 3);
  assert.equal(multiExact.xp, 0);
  assert.equal(multiExact.levelsGained, 2);
  assert.equal(multiExact.stats.fitness, 1);

  // Level 1 (50 XP) + 1000 XP: 100+200+300+400 = 1000 => Level 5, 50 XP carried over, Rank D
  const rankPromotion = applyQuestProgress({ level: 1, xp: 50, stats: {} }, 1000, 'discipline');
  assert.equal(rankPromotion.level, 5);
  assert.equal(rankPromotion.xp, 50);
  assert.equal(rankPromotion.rank, 'D');
  assert.equal(rankPromotion.levelsGained, 4);
  assert.equal(rankPromotion.stats.discipline, 1);
});
