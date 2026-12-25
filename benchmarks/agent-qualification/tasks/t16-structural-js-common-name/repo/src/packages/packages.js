export function createPackages(ctx) {
  return { available: (sku) => ctx.levels.get(sku) > 0 };
}
