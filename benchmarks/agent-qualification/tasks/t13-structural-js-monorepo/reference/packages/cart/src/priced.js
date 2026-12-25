import { lineTotal } from "../../pricing/src/line.js";

/** Cart lines with their amount, for the modules that present or export a cart. */
export function pricedLines(cart) {
  return cart.lines.map((line) => ({ sku: line.sku, qty: line.qty, total: lineTotal(line).net }));
}
