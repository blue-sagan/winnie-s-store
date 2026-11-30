import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSetupToken } from '../src/lib/domain.js';

test('reads the one-time token from a URL hash fragment', () => {
  assert.equal(resolveSetupToken('#setup=abc123'), 'abc123');
});

test('accepts a manually pasted raw token when the browser drops the URL fragment', () => {
  assert.equal(resolveSetupToken('', '  abc123  '), 'abc123');
});

test('accepts a manually pasted full setup URL', () => {
  assert.equal(resolveSetupToken('', 'https://store.example/admin/setup#setup=abc123'), 'abc123');
});

test('returns an empty value when no one-time token is available', () => {
  assert.equal(resolveSetupToken('', ''), '');
});
