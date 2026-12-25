export function exportFeed(skus, { articles }) {
  return skus.map((sku) => `${sku};${articles.get(sku).amount}`).join("\n");
}
