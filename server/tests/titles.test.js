import assert from 'node:assert/strict';
import test from 'node:test';
import { computeUnlockedTitles, formatTitleCatalog } from '../src/utils/titles.js';

test('unlocks First Step, Consistent, Boss Slayer, and Scholar at exact thresholds', () => {
  assert.deepEqual(computeUnlockedTitles({ completedQuestCount: 0 }), []);

  assert.deepEqual(computeUnlockedTitles({ completedQuestCount: 1 }), ['First Step']);

  assert.deepEqual(
    computeUnlockedTitles({
      completedQuestCount: 1,
      streak: { current: 7, longest: 7 },
    }),
    ['First Step', 'Consistent']
  );

  assert.deepEqual(
    computeUnlockedTitles({
      completedQuestCount: 1,
      bossesDefeated: 1,
    }),
    ['First Step', 'Boss Slayer']
  );

  assert.deepEqual(
    computeUnlockedTitles({
      completedQuestCount: 50,
      streak: { current: 2, longest: 10 },
      bossesDefeated: 2,
    }),
    ['First Step', 'Consistent', 'Boss Slayer', 'Scholar']
  );
});

test('formats title catalog and marks equipped title accurately', () => {
  const catalog = formatTitleCatalog({
    completedQuestCount: 3,
    bossesDefeated: 1,
    equippedTitle: 'Boss Slayer',
  });

  const firstStep = catalog.find((t) => t.id === 'First Step');
  const bossSlayer = catalog.find((t) => t.id === 'Boss Slayer');
  const scholar = catalog.find((t) => t.id === 'Scholar');

  assert.equal(firstStep.unlocked, true);
  assert.equal(firstStep.equipped, false);
  assert.equal(bossSlayer.unlocked, true);
  assert.equal(bossSlayer.equipped, true);
  assert.equal(scholar.unlocked, false);
  assert.equal(scholar.equipped, false);
});
