export function withinBudget(skus, budget, index) {
  return skus.filter((sku) => index.has(sku) && index.get(sku).amount <= budget);
}
