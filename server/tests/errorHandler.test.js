import assert from 'node:assert/strict';
import test from 'node:test';
import { errorHandler } from '../src/middleware/errorHandler.js';

function invokeErrorHandler(err) {
  let statusCode = null;
  let body = null;
  const res = {
    status(code) {
      statusCode = code;
      return {
        json(payload) {
          body = payload;
        },
      };
    },
  };
  errorHandler(err, {}, res, () => {});
  return { statusCode, body };
}

test('errorHandler exposes 502/503/504 messages and masks unexpected 500 errors', () => {
  const err504 = Object.assign(new Error('AI request timed out. Please try again.'), {
    statusCode: 504,
  });
  const err502 = Object.assign(new Error('AI returned invalid JSON.'), {
    statusCode: 502,
  });
  const err500 = new Error('Sensitive database stack detail');

  assert.deepEqual(invokeErrorHandler(err504), {
    statusCode: 504,
    body: { message: 'AI request timed out. Please try again.' },
  });
  assert.deepEqual(invokeErrorHandler(err502), {
    statusCode: 502,
    body: { message: 'AI returned invalid JSON.' },
  });
  assert.deepEqual(invokeErrorHandler(err500), {
    statusCode: 500,
    body: { message: 'Internal server error' },
  });
});
