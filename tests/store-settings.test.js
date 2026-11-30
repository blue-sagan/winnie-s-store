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

test('allows countrywide delivery with a fee quoted after the customer submits their location', () => {
  assert.equal(validateStoreSettings({ ...valid, delivery_enabled: true, delivery_areas: 'Countrywide delivery across Kenya', delivery_note: 'Winnie will confirm the delivery charge before processing.' }).ok, true);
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
  assert.deepEqual(calculateDeliveryCharge(valid, 10000), { allowed: false, feeMinor: 0, requiresQuote: false });
});

test('allows enabled delivery with an unconfigured fee as a quote, never as free delivery', () => {
  const settings = { ...valid, delivery_enabled: true, delivery_fee_kes: '' };
  assert.deepEqual(calculateDeliveryCharge(settings, 10000), { allowed: true, feeMinor: 0, requiresQuote: true });
});

test('charges the configured fee in minor units', () => {
  assert.deepEqual(calculateDeliveryCharge({ ...valid, delivery_enabled: true, delivery_fee_kes: '150' }, 10000), { allowed: true, feeMinor: 15000, requiresQuote: false });
});

test('waives delivery fee only at the configured threshold', () => {
  const settings = { ...valid, delivery_enabled: true, delivery_fee_kes: '150', free_delivery_threshold_kes: '2000' };
  assert.deepEqual(calculateDeliveryCharge(settings, 199999), { allowed: true, feeMinor: 15000, requiresQuote: false });
  assert.deepEqual(calculateDeliveryCharge(settings, 200000), { allowed: true, feeMinor: 0, requiresQuote: false });
});
