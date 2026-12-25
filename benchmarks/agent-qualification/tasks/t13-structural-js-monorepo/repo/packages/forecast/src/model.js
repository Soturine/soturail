import { amountFor } from "../../pricing/src/index.js";

export function forecast(lines, { growth = 0.1, measure = amountFor } = {}) {
  const current = lines.reduce((sum, line) => sum + measure(line), 0);
  return current * (1 + growth);
}
