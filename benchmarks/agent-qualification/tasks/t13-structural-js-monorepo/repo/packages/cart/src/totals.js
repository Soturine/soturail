import { lineTotal } from "../../pricing/src/line.js";

export function subtotal(cart) {
  return cart.lines.reduce((sum, line) => sum + lineTotal(line), 0);
}
