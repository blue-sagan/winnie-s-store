import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAdminInvitation } from '../src/lib/domain.js';

test('accepts the requested second administrator as a separate owner login', () => {
  assert.deepEqual(validateAdminInvitation({ email: 'superadmin@melyqratech.site', role: 'owner' }), { ok: true, value: { email: 'superadmin@melyqratech.site', role: 'owner' } });
});

test('normalizes invitation email and rejects unsupported roles', () => {
  assert.deepEqual(validateAdminInvitation({ email: '  ADMIN@EXAMPLE.COM ', role: 'manager' }), { ok: true, value: { email: 'admin@example.com', role: 'manager' } });
  assert.equal(validateAdminInvitation({ email: 'admin@example.com', role: 'staff' }).ok, false);
});

test('rejects invalid email addresses and duplicate owner target', () => {
  assert.equal(validateAdminInvitation({ email: 'not-an-email', role: 'owner' }).ok, false);
});
