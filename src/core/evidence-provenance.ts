import { promises as fs } from "node:fs";
import path from "node:path";
import { ensureWorkspace, getWorkspacePaths, readJsonl, relativeToRoot, writeJson } from "./config.js";
import { runBinding, type RawRunRecord } from "./raw-store.js";
import { makeRailId, pathExists } from "./rail-utils.js";
import { redactText } from "./report-redaction.js";
import { createWorkspaceFingerprint, type WorkspaceFingerprint } from "./workspace-fingerprint.js";
import { createArtifactEnvelope } from "./artifact-envelope.js";
import { listCandidates } from "./candidate-store.js";
import { artifactStore } from "./artifact-store.js";
import { gitChangedFiles } from "./git.js";
import { SOTURAIL_VERSION } from "./version.js";

export type EvidenceStatus = "verified" | "unverified" | "blocked" | "inferred" | "stale";

export interface ProvenanceEvidence {
  schemaVersion: "soturail.evidence.provenance.v1";
  id: string;
  createdAt: string;
  status: EvidenceStatus;
  freshness: "current" | "stale" | "unknown";
  workspace: WorkspaceFingerprint;
  filesRead: Array<{ path: string; status: EvidenceStatus; source: string }>;
  filesChanged: Array<{ path: string; status: EvidenceStatus; source: string }>;
  checks: Array<{ command: string; exitCode: number; status: EvidenceStatus; rawId: string }>;
  reportsGenerated: Array<{ path: string; status: EvidenceStatus }>;
  blockers: string[];
  sourcePaths: string[];
  warnings: string[];
  nextCommands: string[];
  /** Semantic Worker output present in the workspace. Context only — never counted as evidence. */
  semanticCandidates?: { total: number; stale: number; bySkill: Record<string, number>; byCapability: Record<string, number>; countsAsEvidence: false };
}

export async function collectEvidence(root = process.cwd()): Promise<{ dir: string; evidence: ProvenanceEvidence }> {
  await ensureWorkspace(root);
  const paths = getWorkspacePaths(root);
  const workspace = await createWorkspaceFingerprint(root);
  const id = makeRailId("evidence", root);
  const dir = path.join(paths.evidenceDir, id);
  await fs.mkdir(dir, { recursive: true });
  const changed = await gitChangedFiles(root);
  const knowledgeSources = await readKnowledgeSources(paths.knowledgeDir);
  const checks = await recordedChecks(root, workspace.fingerprint);
  const verified = checks.some((check) => check.status === "verified");
  const outdated = checks.filter((check) => check.status === "stale" || check.status === "unverified");
  const reportsGenerated = await listReports(paths.reportsDir, root);
  const blockers = checks.filter((check) => check.status === "blocked").map((check) => `${check.command} exited ${check.exitCode}`);
  const evidence: ProvenanceEvidence = {
    schemaVersion: "soturail.evidence.provenance.v1",
    id,
    createdAt: new Date().toISOString(),
    status: blockers.length > 0 ? "blocked" : verified ? "verified" : "unverified",
    freshness: "current",
    workspace,
    filesRead: knowledgeSources.map((source) => ({ path: source, status: "inferred", source: "knowledge source-map" })),
    filesChanged: (changed ?? []).map((file) => ({ path: file.path, status: "verified", source: file.deleted ? "git status (deleted)" : "git status" })),
    checks,
    reportsGenerated,
    blockers,
    sourcePaths: [...new Set([...knowledgeSources, ...(changed ?? []).filter((file) => !file.deleted).map((file) => file.path), ...reportsGenerated.map((report) => report.path)])],
    warnings: [
      ...(checks.length === 0 ? ["No locally recorded verification checks were found; status remains unverified."] : []),
      ...(outdated.length > 0 ? [`${outdated.length} recorded check(s) did not run against the current workspace and verify nothing: ${outdated.map((check) => check.command).join(", ")}`] : []),
      ...(changed === null ? ["Git status is unavailable; changed files could not be listed."] : [])
    ],
    nextCommands: ["soturail evidence verify", "soturail evidence report"]
  };
  const candidates = await summarizeCandidates(root);
  if (candidates.total > 0) {
    evidence.semanticCandidates = candidates;
    evidence.warnings.push(`${candidates.total} semantic candidate(s) recorded (${candidates.stale} stale); candidates are context, not evidence.`);
  }
  await writeEvidenceArtifacts(dir, evidence);
  return { dir, evidence };
}

export async function verifyEvidence(root = process.cwd()): Promise<{ dir: string; evidence: ProvenanceEvidence }> {
  const latest = await latestEvidence(root);
  if (!latest) throw new Error("No evidence run found. Run: soturail evidence collect");
  const missing: string[] = [];
  const currentWorkspace = await createWorkspaceFingerprint(root);
  for (const source of latest.evidence.sourcePaths) if (!await pathExists(path.resolve(root, source))) missing.push(source);
  const persistentBlockers = latest.evidence.blockers.filter((blocker) => !blocker.startsWith("Workspace fingerprint changed:"));
  const workspaceChanged = !latest.evidence.workspace?.fingerprint || latest.evidence.workspace.fingerprint !== currentWorkspace.fingerprint;
  latest.evidence.blockers = [...new Set([
    ...persistentBlockers,
    ...missing.map((source) => `Missing source: ${source}`),
    ...(workspaceChanged ? [`Workspace fingerprint changed: ${latest.evidence.workspace?.fingerprint ?? "UNAVAILABLE"} -> ${currentWorkspace.fingerprint}`] : [])
  ])];
  latest.evidence.freshness = workspaceChanged ? "stale" : "current";
  latest.evidence.warnings = latest.evidence.warnings.filter((warning) => !warning.startsWith("Evidence verification"));
  latest.evidence.warnings.push(`Evidence verification inspected ${latest.evidence.sourcePaths.length} local source paths without running commands.`);
  latest.evidence.status = workspaceChanged
    ? "stale"
    : latest.evidence.blockers.length > 0
    ? "blocked"
    : latest.evidence.checks.some((check) => check.status === "verified")
      ? "verified"
      : latest.evidence.sourcePaths.length > 0 ? "inferred" : "unverified";
  await writeEvidenceArtifacts(latest.dir, latest.evidence);
  return latest;
}

export async function reportEvidence(root = process.cwd()): Promise<{ dir: string; evidence: ProvenanceEvidence; report: string }> {
  const latest = await latestEvidence(root);
  if (!latest) throw new Error("No evidence run found. Run: soturail evidence collect");
  const report = renderEvidenceReport(latest.evidence);
  await artifactStore.writeText(path.join(latest.dir, "report.md"), report);
  await artifactStore.writeText(path.join(latest.dir, "provenance.md"), renderProvenance(latest.evidence));
  return { ...latest, report };
}

export function renderEvidenceReport(evidence: ProvenanceEvidence): string {
  return [`# Evidence Report ${evidence.id}`, "", `Status: **${evidence.status}**`, `Freshness: **${evidence.freshness}**`, `Workspace fingerprint: \`${evidence.workspace?.fingerprint ?? "UNAVAILABLE"}\``, "", "## Files Read", ...(evidence.filesRead.length ? evidence.filesRead.map((item) => `- [${item.status}] \`${item.path}\` (${item.source})`) : ["- none recorded"]), "", "## Files Changed", ...(evidence.filesChanged.length ? evidence.filesChanged.map((item) => `- [${item.status}] \`${item.path}\` (${item.source})`) : ["- none detected"]), "", "## Checks Referenced", ...(evidence.checks.length ? evidence.checks.map((item) => `- [${item.status}] \`${item.command}\` exit=${item.exitCode} raw=${item.rawId}`) : ["- none recorded"]), "", "## Known Blockers", ...(evidence.blockers.length ? evidence.blockers.map((item) => `- ${item}`) : ["- none"]), "", "## Warnings", ...(evidence.warnings.length ? evidence.warnings.map((item) => `- ${item}`) : ["- none"]), "", "No unsupported verification is claimed. Missing proof remains unverified, inferred, stale or blocked.", ""].join("\n");
}

async function latestEvidence(root: string): Promise<{ dir: string; evidence: ProvenanceEvidence } | null> {
  const base = getWorkspacePaths(root).evidenceDir;
  const entries = (await fs.readdir(base, { withFileTypes: true }).catch(() => [])).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  const latest = entries.at(-1);
  if (!latest) return null;
  const dir = path.join(base, latest);
  return { dir, evidence: JSON.parse(await fs.readFile(path.join(dir, "evidence.json"), "utf8")) as ProvenanceEvidence };
}

async function writeEvidenceArtifacts(dir: string, evidence: ProvenanceEvidence): Promise<void> {
  await writeJson(path.join(dir, "evidence.json"), evidence);
  await artifactStore.writeText(path.join(dir, "report.md"), renderEvidenceReport(evidence));
  await artifactStore.writeText(path.join(dir, "provenance.md"), renderProvenance(evidence));
  const envelope = await createArtifactEnvelope({
    artifactType: "evidence",
    artifactId: evidence.id,
    producer: "soturail.evidence",
    producerVersion: SOTURAIL_VERSION,
    payload: evidence,
    workspace: evidence.workspace,
    status: evidence.status === "verified" ? "verified" : evidence.status === "blocked" ? "blocked" : "unverified"
  });
  envelope.freshness = evidence.freshness;
  await writeJson(path.join(dir, "envelope.json"), envelope);
}

function renderProvenance(evidence: ProvenanceEvidence): string {
  return [`# Provenance ${evidence.id}`, "", `- schemaVersion: ${evidence.schemaVersion}`, `- createdAt: ${evidence.createdAt}`, `- status: ${evidence.status}`, `- freshness: ${evidence.freshness}`, `- workspaceFingerprint: ${evidence.workspace?.fingerprint ?? "UNAVAILABLE"}`, "- collection: local artifacts and read-only git status only", "- commands executed by evidence verification: none", "", "## Source Paths", ...(evidence.sourcePaths.length ? evidence.sourcePaths.map((source) => `- \`${source}\``) : ["- none"]), ""].join("\n");
}

async function readKnowledgeSources(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const sources = new Set<string>();
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const map = await fs.readFile(path.join(dir, entry.name, "source-map.json"), "utf8").then((raw) => JSON.parse(raw) as { sources?: Array<{ path?: string }> }).catch(() => null);
    for (const source of map?.sources ?? []) if (source.path) sources.add(source.path);
  }
  return [...sources].sort();
}

async function listReports(dir: string, root: string): Promise<Array<{ path: string; status: EvidenceStatus }>> {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  return entries.filter((entry) => entry.isFile() && /\.(json|md|html)$/i.test(entry.name)).slice(-20).map((entry) => ({ path: relativeToRoot(root, path.join(dir, entry.name)).replace(/\\/g, "/"), status: "inferred" as const }));
}

/** The checks that ran through SotuRail, and whether each one still says something about the current workspace. */
export async function recordedChecks(root: string, currentFingerprint?: string): Promise<Array<{ command: string; exitCode: number; status: EvidenceStatus; rawId: string }>> {
  const fingerprint = currentFingerprint ?? (await createWorkspaceFingerprint(root)).fingerprint;
  return latestChecks(await readJsonl<RawRunRecord>(getWorkspacePaths(root).rawIndex)).map((record) => ({
    command: redactText(record.command).text,
    exitCode: record.exit_code,
    status: checkStatus(record, fingerprint),
    rawId: record.raw_id
  }));
}

/** Latest run of each check-like command among the most recent records. */
function latestChecks(records: RawRunRecord[]): RawRunRecord[] {
  const latest = new Map<string, RawRunRecord>();
  for (const record of records.slice(-20)) {
    if (!looksLikeCheck(record.command)) continue;
    const key = record.command.trim().replace(/\s+/g, " ");
    latest.delete(key);
    latest.set(key, record);
  }
  return [...latest.values()];
}

/** A pass is evidence only for the workspace it ran against; a failure blocks until the command passes again. */
function checkStatus(record: RawRunRecord, currentFingerprint: string): EvidenceStatus {
  if (record.exit_code !== 0) return "blocked";
  const binding = runBinding(record, currentFingerprint);
  if (binding !== "current") return binding === "stale" ? "stale" : "unverified";
  return "verified";
}

function looksLikeCheck(command: string): boolean {
  return /\b(test|typecheck|build|lint|audit|check|verify|vitest|tsc)\b/i.test(command);
}


async function summarizeCandidates(root: string): Promise<NonNullable<ProvenanceEvidence["semanticCandidates"]>> {
  const views = await listCandidates(root).catch(() => []);
  const count = (key: (view: (typeof views)[number]) => string | undefined) => views.reduce<Record<string, number>>((acc, view) => {
    const value = key(view);
    if (value) acc[value] = (acc[value] ?? 0) + 1;
    return acc;
  }, {});
  return {
    total: views.length,
    stale: views.filter((view) => view.freshness === "stale" || view.sources.some((source) => source.state !== "current" && source.state !== "unhashed")).length,
    bySkill: count((view) => view.candidate.producer.skill),
    byCapability: count((view) => view.candidate.producer.capability),
    countsAsEvidence: false
  };
}
