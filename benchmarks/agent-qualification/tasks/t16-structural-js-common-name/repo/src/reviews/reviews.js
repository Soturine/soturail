export function createReviews(ctx) {
  return { available: (sku) => ctx.levels.get(sku) > 0 };
}
