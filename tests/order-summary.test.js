import test from 'node:test';
import assert from 'node:assert/strict';
import { orderFulfillmentSummary } from '../src/lib/domain.js';

test('shows collection orders without inventing a delivery address', () => {
  assert.deepEqual(orderFulfillmentSummary({ fulfillment_method: 'collection', delivery_address: null }), {
    method: 'Collection',
    address: 'Collection to be arranged with Winnie'
  });
});

test('shows the actual delivery address for delivery orders', () => {
  assert.deepEqual(orderFulfillmentSummary({ fulfillment_method: 'delivery', delivery_address: 'Embu town, near the market' }), {
    method: 'Delivery',
    address: 'Embu town, near the market'
  });
});

test('does not expose arbitrary fulfillment labels', () => {
  assert.deepEqual(orderFulfillmentSummary({ fulfillment_method: 'unexpected', delivery_address: 'somewhere' }), {
    method: 'Collection',
    address: 'Collection to be arranged with Winnie'
  });
});
