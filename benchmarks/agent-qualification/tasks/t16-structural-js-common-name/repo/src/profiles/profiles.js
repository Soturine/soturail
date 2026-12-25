export function createProfiles(ctx) {
  return { available: (sku) => ctx.levels.get(sku) > 0 };
}
