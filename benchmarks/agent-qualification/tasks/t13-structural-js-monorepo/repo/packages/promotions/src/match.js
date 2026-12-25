import { readFileSync } from "node:fs";
import { measures } from "../../pricing/src/measures.js";

const rules = JSON.parse(readFileSync(new URL("../config/rules.json", import.meta.url), "utf8"));

/** Rewards earned by a line. */
export function rewardsFor(line) {
  return rules.filter((rule) => measures[rule.measure](line) >= rule.min).map((rule) => rule.reward);
}
