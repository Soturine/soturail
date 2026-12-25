import "../../plugins/src/builtin.js";
import { call } from "../../plugins/src/registry.js";

export function toCsv(lines) {
  const rows = lines.map((line) => [line.sku, line.qty, call("price.line", line)].join(","));
  return ["sku,qty,amount", ...rows].join("\n");
}
