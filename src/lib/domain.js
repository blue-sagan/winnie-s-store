export function formatKES(minorUnits) {
  if (!Number.isSafeInteger(minorUnits) || minorUnits < 0) throw new RangeError('Amount must be a non-negative integer in minor units');
  return `KSh\u00a0${(minorUnits / 100).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function normalizeKenyanPhone(input) {
  const digits = String(input ?? '').replace(/\D/g, '');
  const national = digits.startsWith('254') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : digits;
  if (!/^7\d{8}$/.test(national) && !/^1\d{8}$/.test(national)) return null;
  return `+254${national}`;
}

export function calculateLineTotal(unitPriceMinor, quantity) {
  if (!Number.isSafeInteger(unitPriceMinor) || unitPriceMinor < 0) throw new RangeError('Invalid unit price');
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) throw new RangeError('Invalid quantity');
  const total = unitPriceMinor * quantity;
  if (!Number.isSafeInteger(total)) throw new RangeError('Line total is too large');
  return total;
}

export function canPurchase(variant, quantity) {
  return Boolean(variant && variant.published && variant.active && Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 99 && Number.isInteger(variant.stock) && variant.stock >= quantity);
}

const ORDER_TRANSITIONS = Object.freeze({
  pending_confirmation: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['ready_for_collection', 'out_for_delivery', 'cancelled'],
  ready_for_collection: ['completed', 'cancelled'],
  out_for_delivery: ['completed', 'cancelled'],
  completed: [],
  cancelled: []
});
export function canTransitionOrder(current, next) { return Boolean(ORDER_TRANSITIONS[current]?.includes(next)); }
export function nextOrderStatuses(current) { return ORDER_TRANSITIONS[current] || []; }

export function orderFulfillmentSummary(order) {
  if (order?.fulfillment_method === 'delivery') {
    return { method: 'Delivery', address: String(order.delivery_address || 'Address not provided') };
  }
  return { method: 'Collection', address: 'Collection to be arranged with Winnie' };
}
