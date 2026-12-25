export function createBasket({ prices }) {
  return { total: (lines) => lines.reduce((sum, line) => sum + line.qty * prices.get(line.sku).amount, 0) };
}
