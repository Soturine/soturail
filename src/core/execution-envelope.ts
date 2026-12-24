import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { createCapabilityEpoch, type CapabilityEpoch } from "./capability-registry.js";
import type { ChangeContract } from "./change-contract.js";
import { changeContractDigest } from "./change-contract.js";
import type { GovernanceVerdict } from "./governance.js";

export const ExecutionEnvelopeSchema = z.object({
  schemaVersion: z.literal("soturail.execution-envelope.v1"),
  id: z.string().min(1),
  runId: z.string().min(1),
  phase: z.enum(["plan", "implement", "review", "release"]),
  actor: z.object({ id: z.string().min(1), type: z.enum(["human", "agent", "automation"]) }),
  action: z.object({ capability: z.string().min(1), payloadDigest: z.string().regex(/^[a-f0-9]{64}$/i) }),
  workspaceFingerprint: z.string().min(1),
  contract: z.object({ id: z.string().min(1), digest: z.string().regex(/^[a-f0-9]{64}$/i) }),
  governance: z.object({ verdict: z.enum(["allow", "deny", "unavailable"]), policyDigest: z.string().min(1) }),
  capabilityEpoch: z.string().min(1),
  issuedAt: z.string().datetime()
});

export type ExecutionEnvelope = z.infer<typeof ExecutionEnvelopeSchema>;

export function digestPayload(payload: unknown): string {
  return createHash("sha256").update(canonicalJson(payload)).digest("hex");
}

export function createExecutionEnvelope(input: {
  runId: string;
  phase: CapabilityEpoch["phase"];
  actor: ExecutionEnvelope["actor"];
  capability: string;
  payload: unknown;
  workspaceFingerprint: string;
  contract: ChangeContract;
  governance: GovernanceVerdict;
  epoch?: CapabilityEpoch;
}): ExecutionEnvelope {
  const epoch = input.epoch ?? createCapabilityEpoch(input.phase);
  const payloadDigest = digestPayload(input.payload);
  if (input.governance.verdict === "allow" && input.governance.payloadDigest?.toLowerCase() !== payloadDigest) throw new Error("Governance verdict was given for a different payload.");
  return ExecutionEnvelopeSchema.parse({
    schemaVersion: "soturail.execution-envelope.v1",
    id: `act-${randomUUID()}`,
    runId: input.runId,
    phase: input.phase,
    actor: input.actor,
    action: { capability: input.capability, payloadDigest },
    workspaceFingerprint: input.workspaceFingerprint,
    contract: { id: input.contract.id, digest: changeContractDigest(input.contract) },
    governance: { verdict: input.governance.verdict, policyDigest: input.governance.policyDigest },
    capabilityEpoch: epoch.id,
    issuedAt: new Date().toISOString()
  });
}

/** Attest an executed payload against the state it runs in: same payload, workspace, contract and capability registry. */
export function verifyExecutionEnvelope(envelope: ExecutionEnvelope, executedPayload: unknown, current: { workspaceFingerprint: string; contract: ChangeContract }): { valid: boolean; status: "ATTESTED" | "NOT_ATTESTED"; reason: string } {
  const refuse = (reason: string) => ({ valid: false, status: "NOT_ATTESTED" as const, reason });
  if (envelope.governance.verdict !== "allow") return refuse(`Governance verdict is ${envelope.governance.verdict}.`);
  if (digestPayload(executedPayload) !== envelope.action.payloadDigest) return refuse("Evaluated payload digest does not match executed payload digest.");
  if (envelope.workspaceFingerprint !== current.workspaceFingerprint) return refuse("The workspace changed after the action was evaluated.");
  if (envelope.contract.id !== current.contract.id || envelope.contract.digest !== changeContractDigest(current.contract)) return refuse("The change contract is not the one the action was evaluated against.");
  if (envelope.capabilityEpoch !== createCapabilityEpoch(envelope.phase).id) return refuse("The capability registry changed after the action was evaluated.");
  return { valid: true, status: "ATTESTED", reason: "Governance allowed this exact payload for the current workspace, contract and capability registry." };
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(",")}}`;
  return JSON.stringify(value);
}
