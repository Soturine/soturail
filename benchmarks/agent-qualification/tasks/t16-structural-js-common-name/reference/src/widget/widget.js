export function renderWidget(sku, view) {
  const price = view.source.get(sku).amount;
  return `<b>${(price / 100).toFixed(2)}</b>`;
}
