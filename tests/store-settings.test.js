import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDeliveryCharge, validateStoreSettings } from '../src/lib/domain.js';

const valid = {
  delivery_enabled: false,
  collection_enabled: true,
  delivery_fee_kes: '',
  free_delivery_threshold_kes: '',
  delivery_areas: '',
  delivery_note: '',
  collection_instructions: '',
  business_hours: '',
  returns_policy: '',
  privacy_policy: '',
  terms: ''
};

test('accepts an unconfigured store without inventing delivery fees or policies', () => {
  assert.deepEqual(validateStoreSettings(valid), { ok: true, value: valid });
});

test('accepts a configured whole-number delivery fee', () => {
  assert.equal(validateStoreSettings({ ...valid, delivery_enabled: true, delivery_fee_kes: '120' }).ok, true);
});

test('rejects delivery being enabled without a configured fee', () => {
  assert.equal(validateStoreSettings({ ...valid, delivery_enabled: true }).ok, false);
});

test('requires collection or delivery to remain available', () => {
  assert.equal(validateStoreSettings({ ...valid, collection_enabled: false }).ok, false);
});

test('rejects negative, fractional and unsafe delivery fees', () => {
  for (const fee of ['-1', '1.5', '999999999999999999999']) {
    assert.equal(validateStoreSettings({ ...valid, delivery_fee_kes: fee, delivery_enabled: true }).ok, false);
  }
});

test('limits policy text lengths to protect storage and admin input', () => {
  assert.equal(validateStoreSettings({ ...valid, terms: 'x'.repeat(10001) }).ok, false);
});

test('blocks delivery until the owner enables it', () => {
  assert.deepEqual(calculateDeliveryCharge(valid, 10000), { allowed: false, feeMinor: 0 });
});

test('charges the configured fee in minor units', () => {
  assert.deepEqual(calculateDeliveryCharge({ ...valid, delivery_enabled: true, delivery_fee_kes: '150' }, 10000), { allowed: true, feeMinor: 15000 });
});

test('waives delivery fee only at the configured threshold', () => {
  const settings = { ...valid, delivery_enabled: true, delivery_fee_kes: '150', free_delivery_threshold_kes: '2000' };
  assert.deepEqual(calculateDeliveryCharge(settings, 199999), { allowed: true, feeMinor: 15000 });
  assert.deepEqual(calculateDeliveryCharge(settings, 200000), { allowed: true, feeMinor: 0 });
});
