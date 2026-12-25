import { promises as fs } from "node:fs";
import path from "node:path";
import { ensureWorkspace, getWorkspacePaths, readJsonl, relativeToRoot, writeJson } from "./config.js";
import { planWorktree } from "./worktree-manager.js";
import type { HarnessFailureRecord } from "./harness-rail.js";
import { recordedChecks, type EvidenceStatus } from "./evidence-provenance.js";
import { listPolicyQueue, type PolicyDecision } from "./policy-rail.js";
import { redactSource } from "./report-redaction.js";
import type { RawRunRecord } from "./raw-store.js";
import { pathExists, stableSlug } from "./rail-utils.js";
import { gitChangedFiles, type GitStatusEntry } from "./git.js";
import { assertArtifactId } from "./workspace-guard.js";

export type WorkflowState = "draft" | "planned" | "active" | "verifying" | "ready_for_review" | "closed" | "blocked";

export interface WorkflowRecord {
  id: string;
  title: string;
  state: WorkflowState;
  created_at: string;
  updated_at: string;
  worktree_path?: string;
  branch?: string;
}

export interface WorkflowStartOptions {
  worktree?: boolean;
  dryRun?: boolean;
}

export interface WorkflowCleanupResult {
  lines: string[];
}

export interface WorkflowPlanRecord {
  schemaVersion: "soturail.workflow.plan.v2";
  id: string;
  title: string;
  status: WorkflowState;
  phase: "plan";
  createdAt: string;
  tasks: string[];
  acceptanceGates: string[];
  rolePacks: string[];
  contextRoutes: string[];
  linkedRunWorkspace: string | null;
  evidencePath: string;
}

export interface WorkflowReviewReport {
  schemaVersion: "soturail.workflow.review.v1";
  id: string;
  workflowId: string;
  createdAt: string;
  perspectives: Array<{ name: WorkflowReviewPerspective; result: WorkflowReviewResult; notes: string[] }>;
}

/** "not_checked" means that a person still has to look: SotuRail has nothing to base a result on. */
export type WorkflowReviewResult = "pass" | "warn" | "fail" | "not_checked";

export type WorkflowReviewPerspective = "security" | "docs" | "tests" | "release" | "context" | "agent-readiness";

export interface WorkflowVerifyReport {
  schemaVersion: "soturail.workflow.verify.v1";
  id: string;
  workflowId: string;
  createdAt: string;
  summary: {
    harnessContract: string;
    policy: string;
    evidence: string;
    diagram: string;
    evalReport: string;
    releasePreflight: string;
  };
  paths: {
    json: string;
    markdown: string;
    review: string;
    harnessContract: string;
    policyQueue: string;
    policyDecisions: string;
    diagramValidation: string;
    evalReport: string;
    releaseNotes: string;
  };
}

const states: WorkflowState[] = ["draft", "planned", "active", "verifying", "ready_for_review", "closed", "blocked"];
const reviewPerspectives: WorkflowReviewPerspective[] = ["security", "docs", "tests", "release", "context", "agent-readiness"];

export async function setupWorkflowRail(root = process.cwd()): Promise<string> {
  await ensureWorkspace(root);
  const paths = getWorkspacePaths(root);
  await fs.mkdir(paths.workflowTemplatesDir, { recursive: true });
  await writeFileIfMissing(path.join(paths.workflowTemplatesDir, "feature.md"), workflowTemplate("feature"));
  await writeFileIfMissing(path.join(paths.workflowTemplatesDir, "release.md"), workflowTemplate("release"));
  if (!(await pathExists(paths.workflowIndexFile))) await writeJson(paths.workflowIndexFile, { schemaVersion: "soturail.workflow.index.v2", workflows: [] });
  if (!(await pathExists(paths.workflowCurrentFile))) await writeJson(paths.workflowCurrentFile, { schemaVersion: "soturail.workflow.current.v1", id: null });
  return [
    "SotuRail workflow setup",
    `workflows_dir: ${relativeToRoot(root, paths.workflowsDir)}`,
    `templates_dir: ${relativeToRoot(root, paths.workflowTemplatesDir)}`,
    `index: ${relativeToRoot(root, paths.workflowIndexFile)}`,
    `current: ${relativeToRoot(root, paths.workflowCurrentFile)}`,
    "next_commands:",
    "- soturail workflow plan \"Task title\"",
    "- soturail workflow work",
    "- soturail workflow review --all",
    "- soturail workflow verify"
  ].join("\n") + "\n";
}

export async function createWorkflow(title: string, root = process.cwd(), now = new Date().toISOString()): Promise<WorkflowRecord> {
  await ensureWorkspace(root);
  const paths = getWorkspacePaths(root);
  const { id, dir } = await reserveWorkflowDirectory(paths.workflowsDir, `${now.slice(0, 10).replace(/-/g, "")}-${slug(title)}`);
  const record: WorkflowRecord = { id, title, state: "draft", created_at: now, updated_at: now };
  await fs.mkdir(path.join(dir, "logs"), { recursive: true });
  await writeWorkflowRecord(dir, record);
  await fs.writeFile(path.join(dir, "plan.md"), `# Plan: ${title}\n\nAdd reviewed plan steps here.\n`, "utf8");
  await fs.writeFile(path.join(dir, "tasks.md"), `# Tasks: ${title}\n\n- [ ] Define the change.\n- [ ] Run explicit verification.\n`, "utf8");
  await fs.writeFile(path.join(dir, "verification.md"), `# Verification: ${title}\n\nConfigured checks: none yet.\n\nChecklist:\n- [ ] npm run build\n- [ ] npm test\n- [ ] npm audit --omit=dev\n`, "utf8");
  await setCurrentWorkflow(id, root);
  await refreshWorkflowIndex(root);
  return record;
}

/** The same title on the same day is another workflow. It must not replace the first one. */
async function reserveWorkflowDirectory(base: string, wanted: string): Promise<{ id: string; dir: string }> {
  await fs.mkdir(base, { recursive: true });
  for (let index = 1; ; index += 1) {
    const id = index === 1 ? wanted : `${wanted}-${index}`;
    const dir = path.join(base, id);
    try {
      await fs.mkdir(dir);
      return { id, dir };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
}

export async function listWorkflows(root = process.cwd()): Promise<WorkflowRecord[]> {
  const paths = getWorkspacePaths(root);
  const entries = await fs.readdir(paths.workflowsDir, { withFileTypes: true }).catch(() => []);
  const records: WorkflowRecord[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === "templates") continue;
    const record = await readWorkflow(entry.name, root).catch(() => null);
    if (record) records.push(record);
  }
  return records.sort((left, right) => right.created_at.localeCompare(left.created_at));
}

export async function readWorkflow(id: string, root = process.cwd()): Promise<WorkflowRecord> {
  const filePath = path.join(getWorkspacePaths(root).workflowsDir, assertArtifactId(id, "workflow id"), "workflow.yml");
  const raw = await fs.readFile(filePath, "utf8").catch(async (error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    throw new Error(await missingWorkflowMessage(id, root));
  });
  const record = parseWorkflow(raw);
  if (!states.includes(record.state)) throw new Error(`Invalid workflow state: ${record.state}`);
  return record;
}

export async function planWorkflow(id: string, root = process.cwd()): Promise<WorkflowRecord> {
  const record = await updateWorkflow(id, root, { state: "planned" });
  const planPath = path.join(getWorkspacePaths(root).workflowsDir, id, "plan.md");
  await appendIfMissing(planPath, "\n## Reviewed Scope\n\n- Problem statement\n- Safety notes\n- Verification plan\n");
  await writeWorkflowPlanRecord(record, root);
  await setCurrentWorkflow(id, root);
  return record;
}

export async function createWorkflowPlan(title: string, root = process.cwd()): Promise<{ record: WorkflowRecord; plan: WorkflowPlanRecord; output: string }> {
  await setupWorkflowRail(root);
  const created = await createWorkflow(title, root);
  const record = await planWorkflow(created.id, root);
  const plan = await writeWorkflowPlanRecord(record, root);
  return {
    record,
    plan,
    output: [
      "SotuRail workflow plan",
      `id: ${record.id}`,
      `title: ${record.title}`,
      `status: ${record.state}`,
      `phase: ${plan.phase}`,
      `plan: ${relativeToRoot(root, path.join(getWorkspacePaths(root).workflowsDir, record.id, "plan.json"))}`,
      `evidence_path: ${plan.evidencePath}`,
      "next_commands:",
      `- soturail workflow work ${record.id}`,
      `- soturail workflow review ${record.id} --all`,
      `- soturail workflow verify ${record.id}`
    ].join("\n") + "\n"
  };
}

export async function currentWorkflowId(root = process.cwd()): Promise<string | null> {
  const paths = getWorkspacePaths(root);
  const raw = await fs.readFile(paths.workflowCurrentFile, "utf8").catch(() => "");
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { id?: string | null };
      if (parsed.id) return parsed.id;
    } catch {
      // Fall back to newest workflow below.
    }
  }
  return (await listWorkflows(root))[0]?.id ?? null;
}

export async function workflowWork(id: string | undefined, note = "Progress recorded.", root = process.cwd()): Promise<string> {
  const workflowId = id ?? await requiredCurrentWorkflow(root);
  const record = await updateWorkflow(workflowId, root, { state: "active" });
  const paths = getWorkspacePaths(root);
  const dir = path.join(paths.workflowsDir, workflowId);
  const workPath = path.join(dir, "work.md");
  const changedFiles = await gitChangedFiles(root);
  const rawRecords = await readJsonl<RawRunRecord>(paths.rawIndex);
  const failures = await readJsonl<HarnessFailureRecord>(paths.harnessFailuresFile);
  await appendIfMissing(workPath, `# Work: ${record.title}\n`);
  await fs.appendFile(workPath, [
    "",
    `## ${new Date().toISOString()}`,
    "",
    note,
    "",
    `- changed_files: ${changedFiles?.length ?? "unavailable"}`,
    `- raw_ids: ${rawRecords.length}`,
    `- harness_failures: ${failures.filter((failure) => failure.workflowId === workflowId || !failure.workflowId).length}`,
    ""
  ].join("\n"), "utf8");
  await setCurrentWorkflow(workflowId, root);
  return [
    "SotuRail workflow work",
    `id: ${workflowId}`,
    `phase: work`,
    `state: ${record.state}`,
    `work_path: ${relativeToRoot(root, workPath)}`,
    `progress_appended: ${note}`,
    `changed_files: ${changedFiles?.length ?? "unavailable"}`,
    `raw_ids: ${rawRecords.length}`,
    `harness_failures: ${failures.length}`
  ].join("\n") + "\n";
}

export async function reviewWorkflow(
  id: string | undefined,
  options: { all?: boolean; perspective?: string } = {},
  root = process.cwd()
): Promise<{ report: WorkflowReviewReport; markdownPath: string; jsonPath: string; output: string }> {
  const workflowId = id ?? await requiredCurrentWorkflow(root);
  const before = await readWorkflow(workflowId, root);
  const selected = options.all || !options.perspective
    ? reviewPerspectives
    : parsePerspective(options.perspective);
  const paths = getWorkspacePaths(root);
  const dir = path.join(paths.workflowsDir, workflowId);
  const changedFiles = await gitChangedFiles(root);
  const failures = await readJsonl<HarnessFailureRecord>(paths.harnessFailuresFile);
  const facts: ReviewFacts = { changedFiles, failures, checks: await recordedChecks(root), secrets: await filesWithSecrets(changedFiles, root) };
  const perspectives = selected.map((name) => ({ name, ...reviewPerspective(name, facts) }));
  const failed = perspectives.some((perspective) => perspective.result === "fail");
  const record = await updateWorkflow(workflowId, root, { state: failed ? "blocked" : "ready_for_review" });
  const common = `Workflow ${record.id} was in state ${before.state}.`;
  const report: WorkflowReviewReport = {
    schemaVersion: "soturail.workflow.review.v1",
    id: `${workflowId}-review`,
    workflowId,
    createdAt: new Date().toISOString(),
    perspectives: perspectives.map(({ name, result, notes }) => ({ name, result, notes: [common, ...notes] }))
  };
  const jsonPath = path.join(dir, "review.json");
  const markdownPath = path.join(dir, "review.md");
  await writeJson(jsonPath, report);
  await fs.writeFile(markdownPath, renderReviewMarkdown(report, record), "utf8");
  await setCurrentWorkflow(workflowId, root);
  return {
    report,
    markdownPath,
    jsonPath,
    output: [
      "SotuRail workflow review",
      `id: ${workflowId}`,
      `state: ${record.state}`,
      `perspectives: ${selected.join(", ")}`,
      ...perspectives.map(({ name, result, notes }) => `- ${name}: ${result} - ${notes[0]}`),
      `review_json: ${relativeToRoot(root, jsonPath)}`,
      `review_md: ${relativeToRoot(root, markdownPath)}`
    ].join("\n") + "\n"
  };
}

export async function startWorkflow(id: string, options: WorkflowStartOptions = {}, root = process.cwd()): Promise<string> {
  const record = await readWorkflow(id, root);
  const lines = [`SotuRail workflow start ${id}${options.worktree ? " --worktree" : ""}${options.dryRun ? " --dry-run" : ""}`];
  let updates: Partial<WorkflowRecord> = { state: "active" };
  if (options.worktree) {
    const plan = await planWorktree(root, id, options.dryRun === true);
    lines.push(`worktree_available: ${plan.available ? "yes" : "no"}`);
    lines.push(`branch: ${plan.branch}`);
    lines.push(`worktree_path: ${relativeToRoot(root, plan.worktreePath)}`);
    lines.push(`message: ${plan.message}`);
    lines.push("rollback:");
    lines.push(`- ${plan.commands[1]}`);
    if (plan.available && !plan.dryRun) {
      updates = { ...updates, branch: plan.branch, worktree_path: plan.worktreePath };
    }
  }
  if (!options.dryRun) {
    await updateWorkflow(id, root, updates);
  } else {
    lines.push(`would_update_state: ${record.state} -> active`);
  }
  return `${lines.join("\n")}\n`;
}

export async function statusWorkflow(id: string, root = process.cwd()): Promise<string> {
  const record = await readWorkflow(id, root);
  return renderWorkflow(record, root);
}

export async function verifyWorkflow(id: string, root = process.cwd()): Promise<string> {
  await updateWorkflow(id, root, { state: "verifying" });
  const paths = getWorkspacePaths(root);
  const verificationPath = path.join(paths.workflowsDir, id, "verification.md");
  const verification = await fs.readFile(verificationPath, "utf8").catch(() => "");
  const configured = verification.match(/^Configured checks:\s*(.+)$/m)?.[1]?.trim();
  const report = await writeVerificationReport(id, root);
  const baseLines = [
    `SotuRail workflow verify ${id}`,
    `verify_json: ${relativeToRoot(root, report.paths.json)}`,
    `verify_md: ${relativeToRoot(root, report.paths.markdown)}`,
    `harness_contract: ${report.summary.harnessContract}`,
    `policy_status: ${report.summary.policy}`,
    `evidence_completeness: ${report.summary.evidence}`,
    `diagram_validation: ${report.summary.diagram}`,
    `eval_report: ${report.summary.evalReport}`,
    `release_preflight: ${report.summary.releasePreflight}`
  ];
  if (!configured || configured === "none yet.") {
    return [
      ...baseLines,
      "configured_checks: none",
      "No commands were run.",
      "Checklist:",
      "- npm run build",
      "- npm test",
      "- npm audit --omit=dev"
    ].join("\n") + "\n";
  }
  return [
    ...baseLines,
    `configured_checks: ${configured}`,
    "SotuRail only runs explicitly configured safe checks through reviewed workflow docs."
  ].join("\n") + "\n";
}

export async function closeWorkflow(id: string, root = process.cwd()): Promise<WorkflowRecord> {
  const record = await readWorkflow(id, root);
  if (record.state === "closed") return record;
  return updateWorkflow(id, root, { state: "closed" });
}

export async function cleanupClosedWorkflows(options: { dryRun?: boolean; yes?: boolean } = {}, root = process.cwd()): Promise<WorkflowCleanupResult> {
  const records = await listWorkflows(root);
  const closed = records.filter((record) => record.state === "closed");
  const paths = getWorkspacePaths(root);
  const lines = [
    "SotuRail workflow cleanup",
    `closed_workflows_count: ${closed.length}`,
    `dry_run: ${options.dryRun === true}`,
    `confirmed: ${options.yes === true}`
  ];
  if (closed.length === 0) {
    lines.push("No closed workflows found.");
    return { lines };
  }
  for (const record of closed) {
    const dir = path.join(paths.workflowsDir, record.id);
    lines.push(`${options.dryRun || !options.yes ? "Would remove" : "Removed"} ${relativeToRoot(root, dir)}`);
    if (!options.dryRun && options.yes) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
  if (!options.dryRun && !options.yes) {
    lines.push("No files removed. Re-run with --closed --yes after review.");
  }
  return { lines };
}

export function renderWorkflowList(records: WorkflowRecord[]): string {
  if (records.length === 0) return "No workflows found.\nCreate one with: soturail workflow new \"Task title\"\n";
  return [
    "SotuRail workflows",
    `workflows_count: ${records.length}`,
    "",
    ...records.map((record) => `- ${record.id} [${record.state}] ${record.title}`)
  ].join("\n") + "\n";
}

export function renderWorkflow(record: WorkflowRecord, root = process.cwd()): string {
  const paths = getWorkspacePaths(root);
  const dir = path.join(paths.workflowsDir, record.id);
  return [
    "SotuRail workflow",
    `path: ${relativeToRoot(root, dir)}`,
    `id: ${record.id}`,
    `title: ${record.title}`,
    `state: ${record.state}`,
    `created_at: ${record.created_at}`,
    `updated_at: ${record.updated_at}`,
    `branch: ${record.branch ?? "none"}`,
    `worktree_path: ${record.worktree_path ? relativeToRoot(root, record.worktree_path) : "none"}`,
    `plan_path: ${relativeToRoot(root, path.join(dir, "plan.md"))}`,
    `tasks_path: ${relativeToRoot(root, path.join(dir, "tasks.md"))}`,
    `verification_path: ${relativeToRoot(root, path.join(dir, "verification.md"))}`
  ].join("\n") + "\n";
}

async function updateWorkflow(id: string, root: string, patch: Partial<WorkflowRecord>): Promise<WorkflowRecord> {
  const paths = getWorkspacePaths(root);
  const dir = path.join(paths.workflowsDir, id);
  const record = await readWorkflow(id, root);
  const next: WorkflowRecord = { ...record, ...patch, updated_at: new Date().toISOString() };
  await writeWorkflowRecord(dir, next);
  await refreshWorkflowIndex(root);
  return next;
}

async function writeWorkflowRecord(dir: string, record: WorkflowRecord): Promise<void> {
  const lines = [
    `id: ${record.id}`,
    `title: ${quote(record.title)}`,
    `state: ${record.state}`,
    `created_at: ${record.created_at}`,
    `updated_at: ${record.updated_at}`,
    ...(record.branch ? [`branch: ${record.branch}`] : []),
    ...(record.worktree_path ? [`worktree_path: ${quote(record.worktree_path)}`] : [])
  ];
  await fs.writeFile(path.join(dir, "workflow.yml"), `${lines.join("\n")}\n`, "utf8");
}

function parseWorkflow(raw: string): WorkflowRecord {
  const values = new Map<string, string>();
  for (const line of raw.split(/\r?\n/)) {
    const match = /^([a-z_]+):\s*(.*)$/.exec(line);
    if (match) values.set(match[1] ?? "", unquote(match[2] ?? ""));
  }
  const id = values.get("id");
  const title = values.get("title");
  const state = values.get("state") as WorkflowState | undefined;
  const created_at = values.get("created_at");
  const updated_at = values.get("updated_at");
  if (!id || !title || !state || !created_at || !updated_at) throw new Error("Invalid workflow.yml");
  const record: WorkflowRecord = {
    id,
    title,
    state,
    created_at,
    updated_at
  };
  const branch = values.get("branch");
  const worktreePath = values.get("worktree_path");
  if (branch) record.branch = branch;
  if (worktreePath) record.worktree_path = worktreePath;
  return record;
}

async function appendIfMissing(filePath: string, content: string): Promise<void> {
  const raw = await fs.readFile(filePath, "utf8").catch(() => "");
  if (!raw.includes(content.trim().split(/\r?\n/)[0] ?? "Reviewed Scope")) {
    await fs.appendFile(filePath, content, "utf8");
  }
}

async function writeWorkflowPlanRecord(record: WorkflowRecord, root: string): Promise<WorkflowPlanRecord> {
  const paths = getWorkspacePaths(root);
  const dir = path.join(paths.workflowsDir, record.id);
  const plan: WorkflowPlanRecord = {
    schemaVersion: "soturail.workflow.plan.v2",
    id: record.id,
    title: record.title,
    status: record.state,
    phase: "plan",
    createdAt: record.created_at,
    tasks: ["Define the change", "Run explicit verification", "Record evidence"],
    acceptanceGates: ["build", "typecheck", "test", "policy", "evidence"],
    rolePacks: ["planner", "executor", "reviewer"],
    contextRoutes: ["workflow", "code", "security"],
    linkedRunWorkspace: await latestRunWorkspaceId(root),
    evidencePath: relativeToRoot(root, path.join(paths.reportsDir, `evidence_${record.id}.md`))
  };
  await writeJson(path.join(dir, "plan.json"), plan);
  return plan;
}

async function writeVerificationReport(id: string, root: string): Promise<WorkflowVerifyReport> {
  const paths = getWorkspacePaths(root);
  const dir = path.join(paths.workflowsDir, id);
  const queue = await listPolicyQueue(root);
  const decisions = await readJsonl<PolicyDecision>(paths.policyDecisionsFile);
  const checks = await recordedChecks(root);
  const reviewPath = path.join(dir, "review.json");
  const diagramValidationPath = path.join(paths.diagramsDir, "validation.json");
  const evalPath = path.join(paths.workspace, "eval", "latest.json");
  const harnessContractPath = path.join(paths.harnessContractsDir, "default.json");
  const releaseNotesPath = await currentReleaseNotesPath(root);
  const jsonPath = path.join(dir, "verify.json");
  const markdownPath = path.join(dir, "verify.md");
  const report: WorkflowVerifyReport = {
    schemaVersion: "soturail.workflow.verify.v1",
    id: `${id}-verify`,
    workflowId: id,
    createdAt: new Date().toISOString(),
    summary: {
      harnessContract: await pathExists(harnessContractPath) ? "present" : "missing",
      policy: queue.length === 0 ? `clear (${decisions.length} decisions)` : `${queue.length} pending`,
      evidence: summarizeChecks(checks),
      diagram: await diagramState(diagramValidationPath),
      evalReport: await pathExists(evalPath) ? relativeToRoot(root, evalPath) : "missing",
      releasePreflight: releaseNotesPath ? `release notes: ${releaseNotesPath}` : "not release-focused"
    },
    paths: {
      json: jsonPath,
      markdown: markdownPath,
      review: relativeToRoot(root, reviewPath),
      harnessContract: relativeToRoot(root, harnessContractPath),
      policyQueue: relativeToRoot(root, paths.policyQueueFile),
      policyDecisions: relativeToRoot(root, paths.policyDecisionsFile),
      diagramValidation: relativeToRoot(root, diagramValidationPath),
      evalReport: await pathExists(evalPath) ? relativeToRoot(root, evalPath) : "missing",
      releaseNotes: releaseNotesPath ?? "missing"
    }
  };
  await writeJson(jsonPath, report);
  await fs.writeFile(markdownPath, renderVerifyMarkdown(report), "utf8");
  return report;
}

function renderReviewMarkdown(report: WorkflowReviewReport, record: WorkflowRecord): string {
  return [
    `# Workflow Review: ${record.title}`,
    "",
    `workflow_id: ${report.workflowId}`,
    `createdAt: ${report.createdAt}`,
    "",
    ...report.perspectives.flatMap((perspective) => [
      `## ${perspective.name}`,
      "",
      `result: ${perspective.result}`,
      ...perspective.notes.map((note) => `- ${note}`),
      ""
    ])
  ].join("\n");
}

function renderVerifyMarkdown(report: WorkflowVerifyReport): string {
  return [
    `# Workflow Verification: ${report.workflowId}`,
    "",
    `createdAt: ${report.createdAt}`,
    "",
    "## Summary",
    "",
    ...Object.entries(report.summary).map(([key, value]) => `- ${key}: ${value}`),
    "",
    "## Paths",
    "",
    ...Object.entries(report.paths).map(([key, value]) => `- ${key}: ${value}`),
    ""
  ].join("\n");
}

function parsePerspective(value: string): WorkflowReviewPerspective[] {
  const normalized = value as WorkflowReviewPerspective;
  if (!reviewPerspectives.includes(normalized)) throw new Error(`Unknown review perspective "${value}". Supported: ${reviewPerspectives.join(", ")}`);
  return [normalized];
}

type RecordedCheck = { command: string; status: EvidenceStatus };

interface ReviewFacts {
  changedFiles: GitStatusEntry[] | null;
  failures: HarnessFailureRecord[];
  checks: RecordedCheck[];
  /** Changed files with a probable secret; null when the changes are unknown. */
  secrets: string[] | null;
}

/** A result only where there is something to base it on. Everything else is a reminder of what a person has to check. */
function reviewPerspective(name: WorkflowReviewPerspective, facts: ReviewFacts): { result: WorkflowReviewResult; notes: string[] } {
  const { changedFiles, failures, checks, secrets } = facts;
  switch (name) {
    case "tests": {
      const failing = checks.filter((check) => check.status === "blocked");
      const current = checks.filter((check) => check.status === "verified");
      if (failing.length > 0) return { result: "fail", notes: [`Last run failed: ${failing.map((check) => check.command).join("; ")}.`] };
      if (current.length === 0) return { result: "not_checked", notes: [checks.length > 0 ? "The recorded checks ran before the last change. Run them again." : "No check was recorded. Run one with: soturail run -- <command>."] };
      return { result: "pass", notes: [`Passed on the current files: ${current.map((check) => check.command).join("; ")}. Whether they cover the change was not checked.`] };
    }
    case "security":
      if (secrets?.length) return { result: "fail", notes: [`Probable secret in: ${secrets.join(", ")}.`] };
      return { result: "not_checked", notes: [secrets === null ? "Git changes are unavailable, so no file was searched for secrets." : `No known secret format in ${changedFiles?.length ?? 0} changed file(s). Nothing else was checked: review access, input handling and exposure.`] };
    case "agent-readiness":
      return failures.length > 0
        ? { result: "warn", notes: [`${failures.length} harness failure(s) recorded; convert them into rules, docs, memory or workflow checks.`] }
        : { result: "not_checked", notes: ["No harness failure recorded. That does not show that an agent can work here."] };
    case "docs":
      return { result: "not_checked", notes: ["Confirm that README, docs and release notes describe the changed behavior."] };
    case "release":
      return { result: "not_checked", notes: ["Tags, npm publish and GitHub releases need explicit human action."] };
    case "context":
      return { result: "not_checked", notes: ["Use context route/select and role packs instead of the whole repository."] };
  }
}

async function filesWithSecrets(changedFiles: GitStatusEntry[] | null, root: string): Promise<string[] | null> {
  if (changedFiles === null) return null;
  const found: string[] = [];
  for (const { path: file } of changedFiles) {
    const absolute = path.resolve(root, file);
    const stat = await fs.lstat(absolute).catch(() => null);
    if (!stat?.isFile() || stat.size > 2 * 1024 * 1024) continue;
    if (redactSource(await fs.readFile(absolute, "utf8").catch(() => ""), file).redactions.length > 0) found.push(file);
  }
  return found;
}

function summarizeChecks(checks: RecordedCheck[]): string {
  const count = (status: EvidenceStatus): number => checks.filter((check) => check.status === status).length;
  if (checks.length === 0) return "needs evidence";
  if (count("blocked") > 0) return `failing (${count("blocked")} of ${checks.length} checks)`;
  return count("verified") === checks.length ? `current (${checks.length} checks passed)` : `outdated (${count("verified")} of ${checks.length} checks ran on the current files)`;
}

async function diagramState(file: string): Promise<string> {
  const raw = await fs.readFile(file, "utf8").catch(() => null);
  if (raw === null) return "not validated";
  try {
    return (JSON.parse(raw) as { valid?: unknown }).valid === true ? "validated" : "invalid";
  } catch {
    return "not validated";
  }
}

async function setCurrentWorkflow(id: string, root: string): Promise<void> {
  const paths = getWorkspacePaths(root);
  await writeJson(paths.workflowCurrentFile, { schemaVersion: "soturail.workflow.current.v1", id });
}

async function refreshWorkflowIndex(root: string): Promise<void> {
  const paths = getWorkspacePaths(root);
  const workflows = await listWorkflows(root).catch(() => []);
  await writeJson(paths.workflowIndexFile, { schemaVersion: "soturail.workflow.index.v2", workflows });
}

async function requiredCurrentWorkflow(root: string): Promise<string> {
  const id = await currentWorkflowId(root);
  if (!id) throw new Error("No current workflow found. Run: soturail workflow plan \"Task title\"");
  return id;
}

async function latestRunWorkspaceId(root: string): Promise<string | null> {
  const dir = getWorkspacePaths(root).runsDir;
  const entries = await fs.readdir(dir).catch(() => []);
  return entries.sort().at(-1) ?? null;
}

async function currentReleaseNotesPath(root: string): Promise<string | null> {
  const packagePath = path.join(root, "package.json");
  const raw = await fs.readFile(packagePath, "utf8").catch(() => "");
  if (!raw) return null;
  try {
    const version = (JSON.parse(raw) as { version?: string }).version;
    if (!version) return null;
    const notes = path.join(root, "docs", "releases", `RELEASE_NOTES_v${version}.md`);
    return await pathExists(notes) ? relativeToRoot(root, notes) : null;
  } catch {
    return null;
  }
}

async function writeFileIfMissing(filePath: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  if (!(await pathExists(filePath))) await fs.writeFile(filePath, content, "utf8");
}

function workflowTemplate(kind: "feature" | "release"): string {
  return [
    `# ${kind === "feature" ? "Feature" : "Release"} Workflow Template`,
    "",
    "## Phases",
    "",
    "- setup",
    "- plan",
    "- work",
    "- review",
    "- verify",
    "- evidence",
    "",
    "## Acceptance Gates",
    "",
    "- build",
    "- typecheck",
    "- test",
    "- policy",
    "- evidence",
    ""
  ].join("\n");
}


function slug(value: string): string {
  return stableSlug(value, { fallback: "workflow", maxLength: 48 });
}

async function missingWorkflowMessage(id: string, root: string): Promise<string> {
  const records = await listWorkflows(root).catch(() => []);
  return [
    `Workflow not found: ${id}`,
    records.length > 0 ? `Valid workflow ids: ${records.map((record) => record.id).join(", ")}` : "No workflows found.",
    "Create one with: soturail workflow new \"Task title\""
  ].join("\n");
}

function quote(value: string): string {
  return JSON.stringify(value);
}

function unquote(value: string): string {
  try {
    return JSON.parse(value) as string;
  } catch {
    return value;
  }
}
