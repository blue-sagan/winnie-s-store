import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAdminPassword } from '../src/lib/domain.js';

test('accepts administrator passwords from 6 through 128 characters', () => {
  assert.equal(validateAdminPassword('12345'), false);
  assert.equal(validateAdminPassword('123456'), true);
  assert.equal(validateAdminPassword('correct-horse-battery'), true);
  assert.equal(validateAdminPassword('x'.repeat(128)), true);
  assert.equal(validateAdminPassword('x'.repeat(129)), false);
  assert.equal(validateAdminPassword(null), false);
});
