import { lineTotal } from "./line.js";

export function receiptTotal(lines) {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}
