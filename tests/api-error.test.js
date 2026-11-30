import test from 'node:test';
import assert from 'node:assert/strict';
import { formatApiError } from '../src/worker/index.js';

test('returns a useful database error message for troubleshooting', () => {
  assert.match(formatApiError(new Error('D1_ERROR: no such table: admin_users')), /no such table: admin_users/);
});

test('redacts credentials and setup tokens from error details', () => {
  const message = formatApiError(new Error('Request failed with password=hunter2 x-setup-token: abc123 Authorization: Bearer secret-value'));
  assert.doesNotMatch(message, /hunter2|abc123|secret-value/);
  assert.match(message, /\[redacted\]/i);
});

test('uses a safe fallback for empty errors and limits message length', () => {
  assert.equal(formatApiError(new Error('')), 'An unexpected server error occurred.');
  assert.ok(formatApiError(new Error('x'.repeat(1000))).length <= 240);
});
