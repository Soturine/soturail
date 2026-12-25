export function takeSnapshot(skus, store) {
  return Object.fromEntries(skus.map((sku) => [sku, store.get(sku).amount]));
}
