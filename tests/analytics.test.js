import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAnalyticsEvent } from '../src/lib/domain.js';

test('accepts only allowlisted analytics events and clean page paths', () => {
  assert.deepEqual(validateAnalyticsEvent({ event_type: 'page_view', path: '/shop' }), { ok: true, value: { event_type: 'page_view', path: '/shop' } });
  assert.equal(validateAnalyticsEvent({ event_type: 'unknown', path: '/' }).ok, false);
  assert.equal(validateAnalyticsEvent({ event_type: 'page_view', path: '/?email=private' }).ok, false);
  assert.equal(validateAnalyticsEvent({ event_type: 'page_view', path: '/#token=secret' }).ok, false);
});