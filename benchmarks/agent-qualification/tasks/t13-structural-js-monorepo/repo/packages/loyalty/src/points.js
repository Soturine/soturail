import { pricedLines } from "../../cart/src/priced.js";

/** One point for each full 10 of every line. */
export function pointsFor(cart) {
  return pricedLines(cart).reduce((points, { total }) => points + Math.floor(total / 10), 0);
}
