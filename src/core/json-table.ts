import { isDeepStrictEqual } from "node:util";
import { estimateTokens } from "./token-estimator.js";

// A list of records as a table: the names of the fields once, then one JSON array per record. Fields that only
// some records have go in a last object, so that a missing field stays different from null.

type Row = Record<string, unknown>;

export interface JsonTable {
  text: string;
  rows: number;
  /** Estimated tokens of the input as it is, of the input without spaces, and of the table. */
  tokens: { input: number; minified: number; table: number };
}

export function toJsonTable(raw: string, key?: string): JsonTable {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("The file is not valid JSON.");
  }
  const list = key === undefined ? value : isRow(value) && Object.hasOwn(value, key) ? value[key] : undefined;
  if (!Array.isArray(list)) {
    const lists = isRow(value) ? Object.keys(value).filter((name) => Array.isArray((value as Row)[name])) : [];
    throw new Error(`${key === undefined ? "The file is not a list of records." : `There is no list in "${key}".`}${lists.length ? ` Lists in it: ${lists.join(", ")}; choose one with --key.` : ""}`);
  }
  const rows = list as unknown[];
  if (rows.length === 0 || !rows.every(isRow)) throw new Error("The list is empty or has items that are not records.");
  const first = rows[0]!;
  const columns = Object.keys(first).filter((name) => rows.every((row) => Object.hasOwn(row, name)));
  const lines = [JSON.stringify(columns), ...rows.map((row) => {
    const rest = Object.entries(row).filter(([name]) => !columns.includes(name));
    return JSON.stringify([...columns.map((name) => row[name]), ...(rest.length ? [Object.fromEntries(rest)] : [])]);
  })];
  const text = `${lines.join("\n")}\n`;
  if (!isDeepStrictEqual(fromJsonTable(text), JSON.parse(JSON.stringify(rows)))) throw new Error("The table would not give the same records back. Use the JSON.");
  return { text, rows: rows.length, tokens: { input: estimateTokens(key === undefined ? raw : JSON.stringify(rows, null, 2)), minified: estimateTokens(JSON.stringify(rows)), table: estimateTokens(text) } };
}

export function fromJsonTable(text: string): Row[] {
  const [columns, ...rows] = text.trimEnd().split("\n").map((line) => JSON.parse(line) as unknown[]);
  return rows.map((cells) => ({
    ...Object.fromEntries((columns as string[]).map((name, index) => [name, cells[index]])),
    ...(cells.length > columns!.length ? cells[columns!.length] as Row : {})
  }));
}

function isRow(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
