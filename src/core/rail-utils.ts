import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";

export function makeRailId(prefix: string, seed = ""): string {
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  return `${prefix}_${stamp}_${sha256Text(`${prefix}:${seed}:${Date.now()}`).slice(0, 8)}`;
}

/** The same input gives the same id, so that recording it twice does not store it twice. */
export function stableRailId(prefix: string, seed: string): string {
  return `${prefix}_${sha256Text(`${prefix}:${seed}`).slice(0, 16)}`;
}

/** The first line that shares the most words with a statement, from 0, or null when none does. */
export function bestMatchingLine(lines: string[], statement: string): number | null {
  const words = [...new Set(statement.toLowerCase().match(/[\p{L}\p{N}@][\p{L}\p{N}_./@-]*[\p{L}\p{N}]/gu) ?? [])].filter((word) => word.length >= 3);
  let best: { index: number; score: number } | null = null;
  lines.forEach((line, index) => {
    const text = line.toLowerCase();
    // A longer word says more: "soturail" more than "the".
    const score = words.reduce((sum, word) => sum + (text.includes(word) ? word.length : 0), 0);
    if (score > (best?.score ?? 3)) best = { index, score };
  });
  return (best as { index: number } | null)?.index ?? null;
}

export function sha256Text(text: string | Buffer): string {
  return createHash("sha256").update(text).digest("hex");
}

export async function pathExists(filePath: string): Promise<boolean> {
  return fs.access(filePath).then(() => true).catch(() => false);
}

export interface StableSlugOptions {
  fallback: string;
  maxLength?: number;
  separator?: "-" | "_";
  /** Append a short digest when non-ASCII letters/digits could not be represented. */
  hashOnLoss?: boolean;
}

/**
 * Locale-neutral machine slug. ASCII input yields the historical slug unchanged;
 * Latin diacritics are folded (NFD); any remaining non-ASCII letters or digits
 * (CJK, Cyrillic, ...) add a digest of the exact input so distinct names never
 * collapse onto the same identifier.
 */
export function stableSlug(value: string, options: StableSlugOptions): string {
  const separator = options.separator ?? "-";
  const maxLength = options.maxLength ?? 64;
  const folded = value.normalize("NFD").replace(/\p{M}+/gu, "");
  const lossy = /[^\x00-\x7f]/u.test(folded.replace(/[^\p{L}\p{N}]+/gu, ""));
  const suffix = lossy && options.hashOnLoss !== false ? `${separator}${sha256Text(value).slice(0, 8)}` : "";
  const edge = separator === "-" ? /^-+|-+$/g : /^_+|_+$/g;
  const base = folded.toLowerCase().replace(/[^a-z0-9]+/g, separator).replace(edge, "").slice(0, Math.max(1, maxLength - suffix.length)).replace(edge, "");
  return `${base || options.fallback}${suffix}`;
}

/**
 * Lexical tokens for the offline fallback ranker. Script-neutral (letters,
 * marks and digits of any script survive); it is not a semantic analyzer and
 * has no per-language word lists. ASCII output is unchanged from v1.5.
 */
export function normalizeWords(value: string): string[] {
  return value
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}_./:-]+/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2)
    .slice(0, 200);
}

export function keywordScore(query: string, text: string): { score: number; reason: string } {
  const needle = query.trim().toLowerCase();
  const haystack = text.toLowerCase();
  const queryWords = new Set(normalizeWords(query));
  const textWords = new Set(normalizeWords(text));
  let score = needle.length > 0 && haystack.includes(needle) ? 8 : 0;
  let overlaps = 0;
  for (const word of queryWords) {
    if (textWords.has(word) || haystack.includes(word)) overlaps += 1;
  }
  score += overlaps * 2;
  const reason = score >= 8
    ? "exact phrase and keyword match"
    : overlaps > 0
      ? `keyword overlap: ${overlaps}`
      : "low local signal";
  return { score, reason };
}

export function summarizeText(text: string, maxChars = 500): string {
  const compact = text.replace(/\s+/g, " ").trim();
  return compact.length <= maxChars ? compact : `${compact.slice(0, maxChars - 3).trimEnd()}...`;
}

