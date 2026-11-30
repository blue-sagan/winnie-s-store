import test from 'node:test';
import assert from 'node:assert/strict';
import { isVariantActive, isInStock } from '../src/lib/domain.js';

test('recognizes active D1 variants returned as integer 1', () => {
  assert.equal(isVariantActive({ is_active: 1 }), true);
});

test('keeps inactive D1 variants disabled when the admin editor opens', () => {
  assert.equal(isVariantActive({ is_active: 0 }), false);
});

test('keeps a listed product unavailable for checkout until real stock is recorded', async () => {
  assert.equal(isInStock({ stock: 0 }), false);
  assert.equal(isInStock({ stock: 3 }), true);
  assert.equal(isInStock({ stock: null }), false);
});
