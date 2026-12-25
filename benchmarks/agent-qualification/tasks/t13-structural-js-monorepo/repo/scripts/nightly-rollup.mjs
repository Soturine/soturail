// Nightly job: totals per warehouse, printed as JSON. Input: a JSON file with order lines.
import { readFileSync } from "node:fs";

const pricing = await import(new URL("../packages/pricing/src/index.js", import.meta.url).href);
const lines = JSON.parse(readFileSync(process.argv[2], "utf8"));
const totals = {};
for (const line of lines) totals[line.warehouse] = (totals[line.warehouse] ?? 0) + pricing.amountFor(line);
process.stdout.write(`${JSON.stringify(totals)}\n`);
