import { amountFor, roundMoney } from "../../pricing/src/index.js";

/** Refund for returned units: proportional to what was paid for the line. */
export function refundFor(line, returnedQty) {
  const paid = amountFor(line);
  return roundMoney((paid / line.qty) * returnedQty);
}
