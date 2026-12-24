import { estimateTokens } from "../core/token-estimator.js";
import { reduceWithNative, type ReducerEngine, type ReductionKind } from "../core/native-engine.js";
import { excerpt } from "./excerpt.js";
import { compactJsonToonWithMetrics } from "./json-toon.js";

export interface CompressionResult {
  compressor: string;
  summary: string;
  compressed_tokens_estimated: number;
  engine: "ts" | "native";
  details?: Record<string, unknown>;
}

export function compressOutput(raw: string, rawId: string): CompressionResult {
  const jsonSummary = compactJsonToonWithMetrics(raw);
  if (jsonSummary) {
    const summary = `${jsonSummary.text.replace("<raw_id>", rawId)}Raw log: soturail expand ${rawId}\n`;
    return {
      compressor: "json-toon-lite",
      summary,
      compressed_tokens_estimated: estimateTokens(summary),
      engine: "ts",
      details: { ...jsonSummary.metrics }
    };
  }
  const summary = excerpt(raw, rawId);
  return { compressor: "excerpt", summary, compressed_tokens_estimated: estimateTokens(summary), engine: "ts" };
}

/** The native reducers select lines by keyword and drop the rest silently, so they run only when asked for. */
export async function compressOutputWithEngine(
  command: string,
  raw: string,
  rawId: string,
  engine: ReducerEngine = "auto",
  root = process.cwd()
): Promise<CompressionResult> {
  if (engine !== "native") return compressOutput(raw, rawId);

  const kind = nativeKindFor(command, raw);
  const summary = await reduceWithNative(kind, raw, rawId, root);
  if (summary) {
    return { compressor: `native-${kind.replace("reduce-", "")}`, summary, compressed_tokens_estimated: estimateTokens(summary), engine: "native" };
  }
  const fallback = compressOutput(raw, rawId);
  return {
    ...fallback,
    compressor: `native-unavailable-${kind.replace("reduce-", "")}`,
    summary: `Native reducer unavailable; fell back to TypeScript reducer.\n\n${fallback.summary}`
  };
}

function nativeKindFor(command: string, raw: string): ReductionKind {
  if (/^\s*[[{]/.test(raw)) return "reduce-json";
  if (/\bgit\s+(status|diff|show|log|branch|checkout|merge|rebase|pull|fetch)\b/i.test(command)) return "reduce-git";
  if (/\b(npm|pnpm|yarn|bun)\s+(run\s+)?test\b|\b(vitest|jest|pytest|mocha|mvn|gradle)\b/i.test(command)) return "reduce-test";
  return "reduce-generic";
}
