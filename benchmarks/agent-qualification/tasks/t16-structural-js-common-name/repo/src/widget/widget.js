export function renderWidget(sku, view) {
  const price = view.source.get(sku);
  return `<b>${(price / 100).toFixed(2)}</b>`;
}
