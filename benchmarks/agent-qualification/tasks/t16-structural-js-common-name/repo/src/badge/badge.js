export function createBadges(ctx) {
  return (sku) => (ctx.catalog.get(sku) < 100 ? "bargain" : "regular");
}
