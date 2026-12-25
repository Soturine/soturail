import { readFileSync } from "node:fs";
import * as pricing from "../../pricing/src/index.js";

const regions = JSON.parse(readFileSync(new URL("../config/regions.json", import.meta.url), "utf8"));

/** Estimated levy of a region: each region says what its rate applies to. */
export function estimateLevy(line, region) {
  const { base, rate } = regions[region];
  return pricing[base](line) * rate;
}
