export function createBadges(ctx) {
  return (sku) => (ctx.catalog.get(sku).amount < 100 ? "bargain" : "regular");
}
