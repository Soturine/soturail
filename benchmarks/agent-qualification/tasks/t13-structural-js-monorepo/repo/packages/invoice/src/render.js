import { lineTotal } from "../../pricing/src/line.js";
import { formatMoney } from "../../format/src/money.js";

export function renderLines(order) {
  return order.lines.map((line) => `${line.sku} x${line.qty} ${formatMoney(lineTotal(line), order.currency)}`).join("\n");
}
