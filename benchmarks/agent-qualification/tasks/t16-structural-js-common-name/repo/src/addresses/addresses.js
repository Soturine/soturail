export function createAddresses(ctx) {
  return { available: (sku) => ctx.levels.get(sku) > 0 };
}
