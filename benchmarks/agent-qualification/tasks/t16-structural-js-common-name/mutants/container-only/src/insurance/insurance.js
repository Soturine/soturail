export function premiumFor(sku, { get }) {
  return Math.ceil(get(sku) * 0.02);
}

export function createInsurance(reader) {
  return { premium: (sku) => premiumFor(sku, { get: (key) => reader.get(key).amount }) };
}
