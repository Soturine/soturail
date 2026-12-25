export function createCalendar(ctx) {
  return { available: (sku) => ctx.levels.get(sku) > 0 };
}
