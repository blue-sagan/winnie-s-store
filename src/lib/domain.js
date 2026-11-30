export function validateAnalyticsEvent(input) {
  const allowed = ['page_view', 'add_to_cart', 'checkout_started', 'order_submitted'];
  const event_type = String(input?.event_type ?? '');
  const path = String(input?.path ?? '/');
  if (!allowed.includes(event_type) || !path.startsWith('/') || path.length > 160 || path.includes('?') || path.includes('#')) return { ok: false, error: 'Invalid analytics event.' };
  return { ok: true, value: { event_type, path } };
}

export function validateAdminPassword(password) {
  return typeof password === 'string' && password.length >= 6 && password.length <= 128;
}

export function resolveSetupToken(hashValue, manualValue = '') {
  const extract = value => {
    const text = String(value ?? '').trim();
    const match = text.match(/(?:^|[#?&])setup=([^&#]+)/);
    if (match) {
      try { return decodeURIComponent(match[1]).trim(); }
      catch { return ''; }
    }
    return text;
  };
  return extract(hashValue) || extract(manualValue);
}

export function validateAdminInvitation(input) {
  const email = String(input?.email ?? '').trim().toLowerCase();
  const role = String(input?.role ?? 'owner');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Enter a valid administrator email address.' };
  if (!['owner', 'manager'].includes(role)) return { ok: false, error: 'Choose an allowed administrator role.' };
  return { ok: true, value: { email, role } };
}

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

export function isVariantActive(variant) { return variant?.is_active === 1 || variant?.is_active === true; }

export function isInStock(variant) { return Number.isSafeInteger(variant?.stock) && variant.stock > 0; }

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

export function calculateDeliveryCharge(settings, subtotalMinor) {
  if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor < 0) throw new RangeError('Invalid subtotal');
  if (!settings?.delivery_enabled) return { allowed: false, feeMinor: 0, requiresQuote: false };
  const feeText = String(settings.delivery_fee_kes ?? '').trim();
  if (!feeText) return { allowed: true, feeMinor: 0, requiresQuote: true };
  const fee = Number(feeText);
  if (!Number.isSafeInteger(fee) || fee < 0 || fee > 1000000) return { allowed: false, feeMinor: 0, requiresQuote: false };
  const threshold = settings.free_delivery_threshold_kes === '' ? null : Number(settings.free_delivery_threshold_kes);
  if (threshold !== null && Number.isSafeInteger(threshold) && subtotalMinor >= threshold * 100) return { allowed: true, feeMinor: 0, requiresQuote: false };
  return { allowed: true, feeMinor: fee * 100, requiresQuote: false };
}

export function validateStoreSettings(input) {
  const fields = ['delivery_areas','delivery_note','collection_instructions','business_hours','returns_policy','privacy_policy','terms'];
  if (!input || typeof input !== 'object' || typeof input.delivery_enabled !== 'boolean' || typeof input.collection_enabled !== 'boolean') return { ok: false, error: 'Choose valid fulfilment options.' };
  if (!input.delivery_enabled && !input.collection_enabled) return { ok: false, error: 'At least one fulfilment option must remain available.' };
  const fee = String(input.delivery_fee_kes ?? '').trim();
  const threshold = String(input.free_delivery_threshold_kes ?? '').trim();
  if (fee && (!/^\d{1,7}$/.test(fee) || Number(fee) > 1000000)) return { ok: false, error: 'Enter a whole-number delivery fee in KSh, or leave it blank so Winnie can quote after receiving the location.' };
  if (threshold && (!/^\d{1,7}$/.test(threshold) || Number(threshold) > 1000000)) return { ok: false, error: 'Enter a valid whole-number free-delivery threshold in KSh.' };
  const value = { delivery_enabled: input.delivery_enabled, collection_enabled: input.collection_enabled, delivery_fee_kes: fee, free_delivery_threshold_kes: threshold };
  for (const field of fields) {
    const text = String(input[field] ?? '');
    if (text.length > 10000) return { ok: false, error: 'One of the policy fields is too long.' };
    value[field] = text;
  }
  return { ok: true, value };
}