export function createGifts(ctx) {
  return { available: (sku) => ctx.levels.get(sku) > 0 };
}
