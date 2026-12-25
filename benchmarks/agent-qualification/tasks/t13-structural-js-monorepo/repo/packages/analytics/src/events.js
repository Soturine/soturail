import { pricedLines } from "../../cart/src/priced.js";

export function checkoutEvent(cart) {
  return JSON.stringify({ type: "checkout", items: pricedLines(cart).map(({ sku, total }) => ({ sku, value: total })) });
}
