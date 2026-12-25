export function createMembers(ctx) {
  return { available: (sku) => ctx.levels.get(sku) > 0 };
}
