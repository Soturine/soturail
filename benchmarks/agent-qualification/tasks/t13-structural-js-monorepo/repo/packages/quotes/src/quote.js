import { amountFor, roundMoney } from "../../pricing/src/index.js";

export function quoteTotal(quote) {
  const amount = quote.lines.map(amountFor).reduce((a, b) => a + b, 0);
  return roundMoney(amount * (1 - (quote.volumeDiscount ?? 0)));
}
