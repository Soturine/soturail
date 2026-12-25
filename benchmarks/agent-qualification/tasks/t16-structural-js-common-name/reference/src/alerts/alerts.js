/** Articles that became cheaper since the last snapshot. */
export function priceDrops(previous, current) {
  return Object.keys(previous).filter((sku) => current.get(sku).amount < previous[sku]);
}
