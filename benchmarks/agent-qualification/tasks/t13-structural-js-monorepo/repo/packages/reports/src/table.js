import { readFileSync } from "node:fs";
import { measures } from "../../pricing/src/measures.js";
import { sumBy } from "../../collections/src/sum-by.js";

const columns = JSON.parse(readFileSync(new URL("../config/columns.json", import.meta.url), "utf8"));

/** One row per report column: title and total over all lines. */
export function salesTable(lines) {
  return columns.map((column) => [column.title, sumBy(lines, measures[column.measure])]);
}
