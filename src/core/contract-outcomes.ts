import { createHash } from "node:crypto";
import path from "node:path";
import { z } from "zod";
import { ArtifactRegistry } from "./artifact-registry.js";
import { artifactStore } from "./artifact-store.js";
import { canonicalJson, contractFoundationDigest, type ChangeContract } from "./change-contract.js";
import { ensureWorkspace, readJsonl } from "./config.js";
import { getCurrentGitCommit } from "./git.js";
import { listReadinessReceipts } from "./readiness-receipt.js";
import { redactText } from "./report-redaction.js";

// What happened after a verdict, as somebody reported it. It is never an input to readiness: a change that was
// accepted once is not thereby verified. Each record carries the checksum of the one before it, so an edited or
// removed record shows. That catches accidents; anyone who can write `.soturail/` can recompute the chain.

export const OUTCOMES = ["accepted", "rejected", "reverted", "incident"] as const;
const Digest = z.string().regex(/^[a-f0-9]{64}$/);

export const ContractOutcomeSchema = z.strictObject({
  schemaVersion: z.literal("soturail.contract-outcome.v1"),
  contract: z.strictObject({ id: z.string().min(1), revision: z.number().int().positive(), foundationDigest: Digest }),
  /** The newest receipt of that revision when the outcome was reported. */
  receipt: z.strictObject({ path: z.string().min(1), checksum: Digest, verdict: z.enum(["ready", "not-ready"]) }).nullable(),
  result: z.enum(OUTCOMES),
  note: z.string(),
  by: z.string().min(1),
  commit: z.string().nullable(),
  recordedAt: z.string().datetime(),
  previous: Digest.nullable(),
  checksum: Digest
});
export type ContractOutcome = z.infer<typeof ContractOutcomeSchema>;

export interface OutcomeLedger {
  records: ContractOutcome[];
  /** Null when the chain holds; otherwise where it breaks. */
  problem: string | null;
}

const ledgerPath = (root: string) => new ArtifactRegistry(root).resolve("outcomes", "contract-outcomes.jsonl");

export async function recordOutcome(contract: ChangeContract, input: { result: ContractOutcome["result"]; by: string; note?: string }, root = process.cwd()): Promise<{ outcome: ContractOutcome; path: string }> {
  if (!input.by.trim()) throw new Error("An outcome requires --by <name>.");
  await ensureWorkspace(root);
  const revision = contract.revision ?? 1;
  const latest = (await listReadinessReceipts(contract, root)).find((view) => view.receipt?.contract.revision === revision && view.status !== "altered");
  const body = {
    schemaVersion: "soturail.contract-outcome.v1" as const,
    contract: { id: contract.id, revision, foundationDigest: contract.foundationDigest ?? contractFoundationDigest(contract) },
    receipt: latest?.receipt ? { path: latest.path, checksum: latest.receipt.checksum, verdict: latest.receipt.verdict } : null,
    result: input.result,
    note: redactText(input.note ?? "").text,
    by: input.by.trim(),
    commit: await getCurrentGitCommit(root),
    recordedAt: new Date().toISOString()
  };
  let outcome: ContractOutcome | undefined;
  const file = ledgerPath(root);
  await artifactStore.updateJsonl<ContractOutcome>(file, (records) => {
    const { problem } = checkChain(records);
    if (problem) throw new Error(`${problem} Nothing was recorded.`);
    const chained = { ...body, previous: records.at(-1)?.checksum ?? null };
    outcome = ContractOutcomeSchema.parse({ ...chained, checksum: checksum(chained) });
    return [...records, outcome];
  });
  return { outcome: outcome!, path: path.relative(root, file).replace(/\\/g, "/") };
}

export async function readOutcomes(root = process.cwd()): Promise<OutcomeLedger> {
  return checkChain(await readJsonl<unknown>(ledgerPath(root)));
}

/** How the changes ended, by the verdict they had. */
export function summarizeOutcomes(records: ContractOutcome[]): Array<{ verdict: "ready" | "not-ready" | "no receipt"; total: number; results: Partial<Record<ContractOutcome["result"], number>> }> {
  return (["ready", "not-ready", "no receipt"] as const).flatMap((verdict) => {
    const group = records.filter((item) => (item.receipt?.verdict ?? "no receipt") === verdict);
    if (group.length === 0) return [];
    const results: Partial<Record<ContractOutcome["result"], number>> = {};
    for (const item of group) results[item.result] = (results[item.result] ?? 0) + 1;
    return [{ verdict, total: group.length, results }];
  });
}

function checkChain(values: unknown[]): OutcomeLedger {
  const records: ContractOutcome[] = [];
  let previous: string | null = null;
  for (const [index, value] of values.entries()) {
    const parsed = ContractOutcomeSchema.safeParse(value);
    if (!parsed.success) return { records, problem: `Outcome ${index + 1} is not valid.` };
    const { checksum: stored, ...body } = parsed.data;
    if (stored !== checksum(body)) return { records, problem: `Outcome ${index + 1} was edited after it was recorded.` };
    if (body.previous !== previous) return { records, problem: `A record before outcome ${index + 1} was removed or moved.` };
    records.push(parsed.data);
    previous = stored;
  }
  return { records, problem: null };
}

function checksum(body: Omit<ContractOutcome, "checksum">): string {
  return createHash("sha256").update(canonicalJson(body)).digest("hex");
}
