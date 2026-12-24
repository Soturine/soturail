import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { canonicalJson, contractFoundationDigest, type ChangeContract, type ReadinessVerdict } from "./change-contract.js";
import { ensureWorkspace, getWorkspacePaths, readJsonl } from "./config.js";
import { contractIntegrity, type LifecycleSnapshot } from "./contract-lifecycle.js";
import { hashFile } from "./git.js";
import type { RawRunRecord } from "./raw-store.js";
import { createWorkspaceFingerprint } from "./workspace-fingerprint.js";
import { assertArtifactId, WorkspaceGuard } from "./workspace-guard.js";

// A readiness receipt records what `contract verify` concluded and on which
// evidence, so a review, handoff or release can cite it later. It never grants
// readiness: readers re-check it against the current state. The checksum detects
// accidental or careless edits; it is not a signature, since anyone who can write
// `.soturail/` can also recompute it.

const Digest = z.string().regex(/^[a-f0-9]{64}$/);

export const ReadinessReceiptSchema = z.strictObject({
  schemaVersion: z.literal("soturail.readiness-receipt.v1"),
  contract: z.strictObject({ id: z.string().min(1), revision: z.number().int().positive(), foundationDigest: Digest }),
  workspaceFingerprint: z.string().min(1),
  verdict: z.enum(["ready", "not-ready"]),
  reasonCodes: z.array(z.string().min(1)),
  /** Recorded runs the verdict looked at, with the digest of each raw log. */
  runs: z.array(z.strictObject({ command: z.string(), state: z.string().min(1), rawId: z.string().min(1).nullable(), exitCode: z.number().int().nullable(), logSha256: Digest.nullable() })),
  attestedBy: z.strictObject({ independentReview: z.string().nullable(), humanApproval: z.string().nullable() }),
  issuedAt: z.string().datetime(),
  checksum: Digest
});
export type ReadinessReceipt = z.infer<typeof ReadinessReceiptSchema>;

export type ReceiptStatus =
  /** Same contract, workspace and logs as when it was issued. */
  | "current"
  | "stale"
  /** The receipt file or a log it cites no longer matches its digest. */
  | "altered"
  | "unreadable";

export interface ReceiptView {
  path: string;
  status: ReceiptStatus;
  reasons: string[];
  receipt: ReadinessReceipt | null;
}

export async function recordReadinessReceipt(contract: ChangeContract, snapshot: LifecycleSnapshot, verdict: ReadinessVerdict, root = process.cwd()): Promise<{ receipt: ReadinessReceipt; path: string }> {
  await ensureWorkspace(root);
  const records = new Map((await readJsonl<RawRunRecord>(getWorkspacePaths(root).rawIndex)).map((record) => [record.raw_id, record]));
  const runs: ReadinessReceipt["runs"] = [];
  for (const item of snapshot.runEvidence) {
    const record = item.rawId ? records.get(item.rawId) : undefined;
    runs.push({ command: item.check, state: item.state, rawId: item.rawId ?? null, exitCode: record?.exit_code ?? null, logSha256: record ? await logDigest(record, root) : null });
  }
  const body = {
    schemaVersion: "soturail.readiness-receipt.v1" as const,
    contract: { id: contract.id, revision: contract.revision ?? 1, foundationDigest: contract.foundationDigest ?? contractFoundationDigest(contract) },
    workspaceFingerprint: snapshot.workspaceFingerprint,
    verdict: verdict.verdict,
    reasonCodes: [...new Set(verdict.details.map((item) => item.code))].sort(),
    runs,
    attestedBy: { independentReview: snapshot.satisfiedBy.independentReview, humanApproval: snapshot.satisfiedBy.humanApproval },
    issuedAt: new Date().toISOString()
  };
  const receipt = ReadinessReceiptSchema.parse({ ...body, checksum: checksum(body) });
  const name = `readiness-${assertArtifactId(contract.id, "contract id")}-r${receipt.contract.revision}-${receipt.checksum.slice(0, 12)}.json`;
  // `wx`: a receipt is written once and never replaced.
  await fs.writeFile(path.join(getWorkspacePaths(root).receiptsDir, name), `${JSON.stringify(receipt, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  return { receipt, path: `.soturail/receipts/${name}` };
}

/** Receipts of a contract, newest first, each re-checked against the current state. */
export async function listReadinessReceipts(contract: ChangeContract, root = process.cwd()): Promise<ReceiptView[]> {
  const paths = getWorkspacePaths(root);
  const prefix = `readiness-${assertArtifactId(contract.id, "contract id")}-r`;
  const names = (await fs.readdir(paths.receiptsDir).catch(() => [] as string[])).filter((name) => name.startsWith(prefix) && /^\d+-[a-f0-9]{12}\.json$/.test(name.slice(prefix.length)));
  if (names.length === 0) return [];
  const fingerprint = (await createWorkspaceFingerprint(root)).fingerprint;
  const records = new Map((await readJsonl<RawRunRecord>(paths.rawIndex)).map((record) => [record.raw_id, record]));
  // Contracts live outside the workspace fingerprint, so an edited or superseded one is only visible here.
  const integrity = await contractIntegrity(contract, root).then((result) => result.reasons, (error: Error) => [{ code: "contract_unverifiable", message: error.message }]);
  const views = await Promise.all(names.map(async (name): Promise<ReceiptView> => {
    const file = `.soturail/receipts/${name}`;
    const parsed = ReadinessReceiptSchema.safeParse(await fs.readFile(path.join(paths.receiptsDir, name), "utf8").then((raw) => JSON.parse(raw) as unknown).catch(() => null));
    if (!parsed.success) return { path: file, status: "unreadable", reasons: ["Not a valid readiness receipt."], receipt: null };
    const receipt = parsed.data;
    const { checksum: stored, ...body } = receipt;
    const altered = stored === checksum(body) ? [] : ["The receipt was edited after it was issued."];
    const stale: string[] = [];
    for (const run of receipt.runs) {
      if (!run.rawId || !run.logSha256) continue;
      const record = records.get(run.rawId);
      const digest = record ? await logDigest(record, root) : null;
      if (digest === null) stale.push(`The log of run ${run.rawId} is no longer available.`);
      else if (digest !== run.logSha256) altered.push(`The log of run ${run.rawId} changed.`);
    }
    if (receipt.workspaceFingerprint !== fingerprint) stale.push("The workspace changed after the receipt was issued.");
    stale.push(...integrity.filter((item) => !receipt.reasonCodes.includes(item.code)).map((item) => item.message));
    if (receipt.contract.id !== contract.id || receipt.contract.revision !== (contract.revision ?? 1) || receipt.contract.foundationDigest !== (contract.foundationDigest ?? contractFoundationDigest(contract))) stale.push("Issued for another revision of the contract.");
    return { path: file, status: altered.length ? "altered" : stale.length ? "stale" : "current", reasons: [...altered, ...stale], receipt };
  }));
  return views.sort((a, b) => (b.receipt?.issuedAt ?? "").localeCompare(a.receipt?.issuedAt ?? ""));
}

async function logDigest(record: RawRunRecord, root: string): Promise<string | null> {
  const file = await new WorkspaceGuard(root).assertAllowedRead(record.path, { allowRaw: true }).catch(() => null);
  return file ? hashFile(file) : null;
}

function checksum(body: Omit<ReadinessReceipt, "checksum">): string {
  return createHash("sha256").update(canonicalJson(body)).digest("hex");
}
