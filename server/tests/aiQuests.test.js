import assert from 'node:assert/strict';
import test from 'node:test';
import { createUserRateLimiter } from '../src/middleware/rateLimit.js';
import { generateAiQuestsWithClient } from '../src/services/aiQuestCore.js';
import {
  buildAiQuestPrompt,
  parseAiGenerateInput,
  parseAiQuestResponse,
} from '../src/utils/aiQuestParser.js';

test('validates goal length and availableMinutes bounds', () => {
  const valid = parseAiGenerateInput({
    goal: '  Practice algorithms and run 5k  ',
    availableMinutes: 60,
  });
  assert.deepEqual(valid, {
    goal: 'Practice algorithms and run 5k',
    availableMinutes: 60,
  });

  assert.throws(() => parseAiGenerateInput({ goal: 'hi', availableMinutes: 30 }), {
    statusCode: 400,
  });
  assert.throws(
    () => parseAiGenerateInput({ goal: 'a'.repeat(301), availableMinutes: 30 }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAiGenerateInput({ goal: 'Valid goal', availableMinutes: 4 }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAiGenerateInput({ goal: 'Valid goal', availableMinutes: 481 }),
    { statusCode: 400 }
  );
  assert.throws(
    () => parseAiGenerateInput({ goal: 'Valid goal', availableMinutes: 15.5 }),
    { statusCode: 400 }
  );
});

test('prompt builder includes only goal, time, level, and recent quest titles', () => {
  const prompt = buildAiQuestPrompt({
    goal: 'Build REST API',
    availableMinutes: 90,
    level: 7,
    recentQuestTitles: ['Solve 2 DP problems', 'Read 10 pages'],
  });

  assert.match(prompt, /Hunter Level: 7/);
  assert.match(prompt, /Available Time: 90 minutes/);
  assert.match(prompt, /Goal: Build REST API/);
  assert.match(prompt, /Solve 2 DP problems \| Read 10 pages/);
  assert.match(prompt, /break it down into small, sequential/i);
  assert.equal(prompt.includes('@'), false);
  assert.equal(prompt.toLowerCase().includes('password'), false);
});

test('mocked Gemini valid JSON returns up to 5 sanitized quests and ignores AI XP', async () => {
  let capturedRequest = null;
  const mockClient = {
    models: {
      async generateContent(req) {
        capturedRequest = req;
        return {
          text: JSON.stringify({
            quests: [
              {
                title: 'Implement binary search',
                description: 'Write iterative and recursive versions',
                type: 'daily',
                difficulty: 'D',
                stat: 'coding',
                xpReward: 99999,
              },
              {
                title: 'Study system design',
                description: 'Summarize caching patterns',
                type: 'main',
                difficulty: 'B',
                stat: 'knowledge',
              },
              { title: 'Sprint intervals', description: '20 min run', type: 'daily', difficulty: 'C', stat: 'fitness' },
              { title: 'Deep work block', description: 'Zero phone', type: 'daily', difficulty: 'E', stat: 'discipline' },
              { title: 'Mock interview', description: 'Full 45m session', type: 'boss', difficulty: 'A', stat: 'coding' },
              { title: 'Extra 6th quest', description: 'Should be capped', type: 'daily', difficulty: 'E', stat: 'coding' },
            ],
          }),
        };
      },
    },
  };

  const result = await generateAiQuestsWithClient({
    aiClient: mockClient,
    model: 'gemini-3.5-flash-lite',
    context: {
      goal: 'Interview prep',
      availableMinutes: 120,
      level: 4,
      recentQuestTitles: ['Review arrays'],
    },
  });

  assert.equal(capturedRequest.model, 'gemini-3.5-flash-lite');
  assert.equal(capturedRequest.config.responseMimeType, 'application/json');
  assert.ok(capturedRequest.config.responseJsonSchema);
  assert.equal(result.suggestions.length, 5);
  assert.equal(result.suggestions[0].xpReward, 25);
  assert.equal(result.suggestions[4].type, 'boss');
  assert.equal(result.suggestions[4].xpReward, 150);
});

test('rejects invalid JSON and invalid quest fields from AI response', async () => {
  const invalidJsonClient = {
    models: {
      async generateContent() {
        return { text: '{ not valid json' };
      },
    },
  };

  await assert.rejects(
    () =>
      generateAiQuestsWithClient({
        aiClient: invalidJsonClient,
        model: 'gemini-3.5-flash-lite',
        context: { goal: 'Learn SQL', availableMinutes: 30, level: 1, recentQuestTitles: [] },
      }),
    { statusCode: 502 }
  );

  assert.throws(
    () =>
      parseAiQuestResponse(
        JSON.stringify({
          quests: [
            {
              title: 'Bad quest',
              description: 'Invalid stat and difficulty',
              type: 'main',
              difficulty: 'Z',
              stat: 'magic',
            },
          ],
        })
      ),
    { statusCode: 502 }
  );

  assert.throws(() => parseAiQuestResponse(JSON.stringify({ quests: [] })), {
    statusCode: 502,
  });
});

test('handles AI API failures, rate-limit errors, and timeouts cleanly', async () => {
  const failingClient = {
    models: {
      async generateContent() {
        throw new Error('Upstream network error');
      },
    },
  };

  await assert.rejects(
    () =>
      generateAiQuestsWithClient({
        aiClient: failingClient,
        model: 'gemini-3.5-flash-lite',
        context: { goal: 'Study math', availableMinutes: 45, level: 2, recentQuestTitles: [] },
      }),
    { statusCode: 502 }
  );

  const quotaClient = {
    models: {
      async generateContent() {
        const err = new Error('Resource exhausted');
        err.status = 429;
        throw err;
      },
    },
  };

  await assert.rejects(
    () =>
      generateAiQuestsWithClient({
        aiClient: quotaClient,
        model: 'gemini-3.5-flash-lite',
        context: { goal: 'Study math', availableMinutes: 45, level: 2, recentQuestTitles: [] },
      }),
    { statusCode: 429 }
  );

  const slowClient = {
    models: {
      generateContent() {
        return new Promise(() => { });
      },
    },
  };

  await assert.rejects(
    () =>
      generateAiQuestsWithClient({
        aiClient: slowClient,
        model: 'gemini-3.5-flash-lite',
        timeoutMs: 25,
        context: { goal: 'Study math', availableMinutes: 45, level: 2, recentQuestTitles: [] },
      }),
    { statusCode: 504 }
  );
});

test('per-user rate limiter enforces limit per user and resets after window', () => {
  let currentTime = 1_000_000;
  const limiter = createUserRateLimiter({
    windowMs: 60_000,
    maxRequests: 2,
    now: () => currentTime,
  });

  function invoke(userId) {
    let nextCalled = false;
    let status = 200;
    let body = null;
    const headers = {};
    const res = {
      set(k, v) {
        headers[k] = v;
      },
      status(code) {
        status = code;
        return {
          json(payload) {
            body = payload;
          },
        };
      },
    };
    limiter({ userId }, res, () => {
      nextCalled = true;
    });
    return { nextCalled, status, body, headers };
  }

  assert.equal(invoke('user-1').nextCalled, true);
  assert.equal(invoke('user-1').nextCalled, true);

  const blocked = invoke('user-1');
  assert.equal(blocked.nextCalled, false);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers['Retry-After'], '60');

  // Other user is isolated
  assert.equal(invoke('user-2').nextCalled, true);

  // Advances past 60s window
  currentTime += 61_000;
  assert.equal(invoke('user-1').nextCalled, true);
});
