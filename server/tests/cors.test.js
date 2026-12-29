import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAllowedOrigins, isOriginAllowed } from '../src/config/cors.js';

test('CORS allows https://localhost, capacitor://localhost, and configured CLIENT_URL origins', () => {
  const allowed = buildAllowedOrigins('https://system-app.vercel.app, http://localhost:5173');

  assert.equal(isOriginAllowed('https://localhost', allowed), true);
  assert.equal(isOriginAllowed('capacitor://localhost', allowed), true);
  assert.equal(isOriginAllowed('https://system-app.vercel.app', allowed), true);
  assert.equal(isOriginAllowed('http://localhost:5173', allowed), true);
  assert.equal(isOriginAllowed(undefined, allowed), true);
  assert.equal(isOriginAllowed('https://evil.example.com', allowed), false);
});
