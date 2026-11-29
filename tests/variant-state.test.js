import test from 'node:test';
import assert from 'node:assert/strict';
import { isVariantActive } from '../src/lib/domain.js';

test('recognizes active D1 variants returned as integer 1', () => {
  assert.equal(isVariantActive({ is_active: 1 }), true);
});

test('keeps inactive D1 variants disabled when the admin editor opens', () => {
  assert.equal(isVariantActive({ is_active: 0 }), false);
});
