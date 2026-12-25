import { pricedLines } from "../../cart/src/priced.js";

/** Shipping is free when one line alone reaches the threshold. */
export function hasFreeShipping(cart, threshold = 80) {
  return pricedLines(cart).some((line) => line.total >= threshold);
}
