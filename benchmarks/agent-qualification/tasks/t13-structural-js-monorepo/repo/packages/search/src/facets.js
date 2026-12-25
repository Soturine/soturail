import "../../plugins/src/builtin.js";
import { call } from "../../plugins/src/registry.js";

const BANDS = [[0, "low"], [50, "mid"], [200, "high"]];

/** Price band of a line, used to group search results. */
export function priceBand(line) {
  const value = call("price.line", line);
  return BANDS.filter(([from]) => value >= from).at(-1)?.[1] ?? "none";
}
