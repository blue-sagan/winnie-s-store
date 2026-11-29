import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAdminPassword } from '../src/lib/domain.js';

test('requires administrator passwords to be at least 14 characters and at most 128', () => {
  assert.equal(validateAdminPassword('short'), false);
  assert.equal(validateAdminPassword('correct-horse-battery'), true);
  assert.equal(validateAdminPassword('x'.repeat(129)), false);
  assert.equal(validateAdminPassword(null), false);
});
