import test from 'node:test';
import assert from 'node:assert/strict';
import { formatKES, normalizeKenyanPhone, calculateLineTotal, canPurchase, canTransitionOrder } from '../src/lib/domain.js';

test('formats integer minor units as Kenyan shillings without floating point drift', () => {
  assert.equal(formatKES(123456), 'KSh 1,234.56');
});

test('normalizes common Kenyan mobile formats to E.164', () => {
  assert.equal(normalizeKenyanPhone('0724 631 605'), '+254724631605');
  assert.equal(normalizeKenyanPhone('254724631605'), '+254724631605');
});

test('rejects invalid Kenyan phone numbers', () => {
  assert.equal(normalizeKenyanPhone('07123'), null);
});

test('calculates cart line totals using integer minor units', () => {
  assert.equal(calculateLineTotal(125050, 3), 375150);
});

test('prevents checkout for unpublished, unavailable or insufficient-stock variants', () => {
  assert.equal(canPurchase({ published: true, active: true, stock: 4 }, 3), true);
  assert.equal(canPurchase({ published: false, active: true, stock: 4 }, 1), false);
  assert.equal(canPurchase({ published: true, active: true, stock: 1 }, 2), false);
});

test('allows only valid forward order status transitions', () => {
  assert.equal(canTransitionOrder('pending_confirmation', 'confirmed'), true);
  assert.equal(canTransitionOrder('processing', 'out_for_delivery'), true);
  assert.equal(canTransitionOrder('completed', 'processing'), false);
  assert.equal(canTransitionOrder('cancelled', 'confirmed'), false);
  assert.equal(canTransitionOrder('unknown', 'completed'), false);
});
