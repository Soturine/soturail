import { promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { artifactStore } from "./artifact-store.js";
import { pathExists } from "./rail-utils.js";
import { assertStaysInProject } from "./workspace-guard.js";

export const WORKSPACE_DIR = ".soturail";

export const DEFAULT_BINARY_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "pdf",
  "zip",
  "tgz",
  "exe",
  "dll",
  "so",
  "class",
  "jar",
  "mp4",
  "mp3",
  "wav"
] as const;

export const ConfigSchema = z.object({
  schema_version: z.literal(1).default(1),
  project_name: z.string().default("soturail-project"),
  workspace_dir: z.string().default(WORKSPACE_DIR),
  max_file_size_kb: z.number().int().positive().max(10240).default(512),
  ignore_extensions: z.array(z.string()).default([...DEFAULT_BINARY_EXTENSIONS]),
  response_compression: z
    .object({
      default_mode: z.enum(["normal", "concise", "ultra", "review", "commit", "debug", "docs"]).default("normal"),
      preserve_code_blocks: z.boolean().default(true),
      preserve_security_warnings: z.boolean().default(true)
    })
    .default({ default_mode: "normal", preserve_code_blocks: true, preserve_security_warnings: true }),
  cache: z
    .object({
      dynamic_footer_token_budget: z.number().int().positive().max(10000).default(800)
    })
    .default({ dynamic_footer_token_budget: 800 }),
  context: z
    .object({
      max_tokens: z.number().int().positive().max(1_000_000).default(12000),
      max_bytes: z.number().int().positive().max(10_000_000).default(48000)
    })
    .default({ max_tokens: 12000, max_bytes: 48000 }),
  dedupe: z
    .object({
      enabled: z.boolean().default(true),
      mode: z.enum(["conservative"]).default("conservative"),
      blockMinLines: z.number().int().positive().max(1000).default(8),
      recentWindow: z.number().int().positive().max(1000).default(10),
      preserveErrorBlocks: z.boolean().default(true),
      similar_dedupe: z.enum(["off", "conservative"]).default("off")
    })
    .default({
      enabled: true,
      mode: "conservative",
      blockMinLines: 8,
      recentWindow: 10,
      preserveErrorBlocks: true,
      similar_dedupe: "off"
    })
});

export type SotuRailConfig = z.infer<typeof ConfigSchema>;

export const defaultConfig: SotuRailConfig = ConfigSchema.parse({});

export interface WorkspacePaths {
  root: string;
  workspace: string;
  configDir: string;
  configFile: string;
  rawDir: string;
  rawIndex: string;
  indexesDir: string;
  memoryDir: string;
  memoryFile: string;
  memoryRecordsFile: string;
  memoryConsolidatedFile: string;
  specsDir: string;
  metricsDir: string;
  metricsFile: string;
  cacheDir: string;
  cacheBlocks: string;
  dedupeDir: string;
  dedupeIndex: string;
  hooksDir: string;
  hooksHosts: string;
  rulesDir: string;
  rulesFile: string;
  rulesChecklist: string;
  rulesCitations: string;
  rulesValidatorsDir: string;
  memoryPendingFile: string;
  memoryApprovedFile: string;
  skillsDir: string;
  exportsDir: string;
  skillExportsDir: string;
  hookExportsDir: string;
  agentExportsDir: string;
  mcpExportsDir: string;
  contextDir: string;
  contextSelectionsDir: string;
  candidatesDir: string;
  contextOffloadDir: string;
  contextRolePacksDir: string;
  harnessDir: string;
  harnessFailuresFile: string;
  harnessContractsDir: string;
  harnessAuditJson: string;
  harnessAuditMd: string;
  stateDir: string;
  featureListFile: string;
  progressFile: string;
  sessionFile: string;
  sessionHandoffFile: string;
  knowledgeDir: string;
  evidenceDir: string;
  taskletsDir: string;
  evalsDir: string;
  policyDir: string;
  policyQueueFile: string;
  policyDecisionsFile: string;
  fsDir: string;
  fsSnapshotsDir: string;
  runsDir: string;
  reportsDir: string;
  workflowsDir: string;
  workflowTemplatesDir: string;
  workflowCurrentFile: string;
  workflowIndexFile: string;
  worktreesDir: string;
  diagramsDir: string;
  diagramsIndexFile: string;
  brainDir: string;
  brainClaimsFile: string;
  brainDecisionsFile: string;
  brainBugsFile: string;
  brainGapsFile: string;
  brainRulesFile: string;
  brainStaleEventsFile: string;
  brainExportsDir: string;
  brainProjectProfileFile: string;
  brainArchitectureFile: string;
  brainIndexFile: string;
  brainFreshnessFile: string;
  brainDoctorFile: string;
  brainReverseScanJson: string;
  brainReverseScanMd: string;
  brainSpecsDir: string;
  brainConsolidatedClaimsFile: string;
  brainConsolidationReportJson: string;
  brainConsolidationReportMd: string;
  brainRepairPlanJson: string;
  brainRepairPlanMd: string;
  artifactsDir: string;
  capabilitiesDir: string;
  contractsDir: string;
  localIndexDir: string;
  migrationsDir: string;
  outcomesDir: string;
  receiptsDir: string;
}

export interface EnsureResult {
  created: string[];
  skipped: string[];
}

export function getWorkspacePaths(root = process.cwd(), workspaceDir = WORKSPACE_DIR): WorkspacePaths {
  const resolvedRoot = path.resolve(root);
  const workspace = path.resolve(resolvedRoot, workspaceDir);
  return {
    root: resolvedRoot,
    workspace,
    configDir: path.resolve(workspace, "config"),
    configFile: path.resolve(workspace, "config", "config.json"),
    rawDir: path.resolve(workspace, "raw"),
    rawIndex: path.resolve(workspace, "raw", "index.jsonl"),
    indexesDir: path.resolve(workspace, "indexes"),
    memoryDir: path.resolve(workspace, "memory"),
    memoryFile: path.resolve(workspace, "memory", "memory.jsonl"),
    memoryRecordsFile: path.resolve(workspace, "memory", "records.jsonl"),
    memoryConsolidatedFile: path.resolve(workspace, "memory", "consolidated.jsonl"),
    specsDir: path.resolve(workspace, "specs"),
    metricsDir: path.resolve(workspace, "metrics"),
    metricsFile: path.resolve(workspace, "metrics", "events.jsonl"),
    cacheDir: path.resolve(workspace, "cache"),
    cacheBlocks: path.resolve(workspace, "cache", "blocks.jsonl"),
    dedupeDir: path.resolve(workspace, "dedupe"),
    dedupeIndex: path.resolve(workspace, "dedupe", "index.jsonl"),
    hooksDir: path.resolve(workspace, "hooks"),
    hooksHosts: path.resolve(workspace, "hooks", "hosts.json"),
    rulesDir: path.resolve(workspace, "rules"),
    rulesFile: path.resolve(workspace, "rules", "rules.yml"),
    rulesChecklist: path.resolve(workspace, "rules", "checklist.md"),
    rulesCitations: path.resolve(workspace, "rules", "citations.json"),
    rulesValidatorsDir: path.resolve(workspace, "rules", "validators"),
    memoryPendingFile: path.resolve(workspace, "memory", "pending.jsonl"),
    memoryApprovedFile: path.resolve(workspace, "memory", "approved.jsonl"),
    skillsDir: path.resolve(workspace, "skills"),
    exportsDir: path.resolve(workspace, "exports"),
    skillExportsDir: path.resolve(workspace, "exports", "skills"),
    hookExportsDir: path.resolve(workspace, "exports", "hooks"),
    agentExportsDir: path.resolve(workspace, "exports", "agents"),
    mcpExportsDir: path.resolve(workspace, "exports", "mcp"),
    contextDir: path.resolve(workspace, "context"),
    contextSelectionsDir: path.resolve(workspace, "context", "selections"),
    candidatesDir: path.resolve(workspace, "candidates"),
    contextOffloadDir: path.resolve(workspace, "context", "offload"),
    contextRolePacksDir: path.resolve(workspace, "context", "role-packs"),
    harnessDir: path.resolve(workspace, "harness"),
    harnessFailuresFile: path.resolve(workspace, "harness", "failures.jsonl"),
    harnessContractsDir: path.resolve(workspace, "harness", "contracts"),
    harnessAuditJson: path.resolve(workspace, "harness", "audit.json"),
    harnessAuditMd: path.resolve(workspace, "harness", "audit.md"),
    stateDir: path.resolve(workspace, "state"),
    featureListFile: path.resolve(workspace, "state", "feature_list.json"),
    progressFile: path.resolve(workspace, "state", "progress.md"),
    sessionFile: path.resolve(workspace, "state", "session.json"),
    sessionHandoffFile: path.resolve(workspace, "state", "session-handoff.md"),
    knowledgeDir: path.resolve(workspace, "knowledge"),
    evidenceDir: path.resolve(workspace, "evidence"),
    taskletsDir: path.resolve(workspace, "tasklets"),
    evalsDir: path.resolve(workspace, "evals"),
    policyDir: path.resolve(workspace, "policy"),
    policyQueueFile: path.resolve(workspace, "policy", "queue.jsonl"),
    policyDecisionsFile: path.resolve(workspace, "policy", "decisions.jsonl"),
    fsDir: path.resolve(workspace, "fs"),
    fsSnapshotsDir: path.resolve(workspace, "fs", "snapshots"),
    runsDir: path.resolve(workspace, "runs"),
    reportsDir: path.resolve(workspace, "reports"),
    workflowsDir: path.resolve(workspace, "workflows"),
    workflowTemplatesDir: path.resolve(workspace, "workflows", "templates"),
    workflowCurrentFile: path.resolve(workspace, "workflows", "current.json"),
    workflowIndexFile: path.resolve(workspace, "workflows", "index.json"),
    worktreesDir: path.resolve(workspace, "worktrees"),
    diagramsDir: path.resolve(workspace, "diagrams"),
    diagramsIndexFile: path.resolve(workspace, "diagrams", "index.json"),
    brainDir: path.resolve(workspace, "brain"),
    brainClaimsFile: path.resolve(workspace, "brain", "claims.jsonl"),
    brainDecisionsFile: path.resolve(workspace, "brain", "decisions.jsonl"),
    brainBugsFile: path.resolve(workspace, "brain", "bugs.jsonl"),
    brainGapsFile: path.resolve(workspace, "brain", "gaps.jsonl"),
    brainRulesFile: path.resolve(workspace, "brain", "rules.jsonl"),
    brainStaleEventsFile: path.resolve(workspace, "brain", "stale-events.jsonl"),
    brainExportsDir: path.resolve(workspace, "brain", "exports"),
    brainProjectProfileFile: path.resolve(workspace, "brain", "project-profile.json"),
    brainArchitectureFile: path.resolve(workspace, "brain", "architecture.json"),
    brainIndexFile: path.resolve(workspace, "brain", "brain-index.json"),
    brainFreshnessFile: path.resolve(workspace, "brain", "freshness.json"),
    brainDoctorFile: path.resolve(workspace, "brain", "doctor.json"),
    brainReverseScanJson: path.resolve(workspace, "brain", "reverse-scan.json"),
    brainReverseScanMd: path.resolve(workspace, "brain", "reverse-scan.md"),
    brainSpecsDir: path.resolve(workspace, "brain", "specs"),
    brainConsolidatedClaimsFile: path.resolve(workspace, "brain", "consolidated-claims.jsonl"),
    brainConsolidationReportJson: path.resolve(workspace, "brain", "consolidation-report.json"),
    brainConsolidationReportMd: path.resolve(workspace, "brain", "consolidation-report.md"),
    brainRepairPlanJson: path.resolve(workspace, "brain", "stale-repair-plan.json"),
    brainRepairPlanMd: path.resolve(workspace, "brain", "stale-repair-plan.md"),
    artifactsDir: path.resolve(workspace, "artifacts"),
    capabilitiesDir: path.resolve(workspace, "capabilities"),
    contractsDir: path.resolve(workspace, "contracts"),
    localIndexDir: path.resolve(workspace, "index"),
    migrationsDir: path.resolve(workspace, "migrations"),
    outcomesDir: path.resolve(workspace, "outcomes"),
    receiptsDir: path.resolve(workspace, "receipts")
  };
}

export function relativeToRoot(root: string, absolutePath: string): string {
  return path.normalize(path.relative(path.resolve(root), path.resolve(absolutePath)));
}


export async function ensureDir(dirPath: string, result?: EnsureResult, root?: string): Promise<void> {
  const alreadyExists = await pathExists(dirPath);
  await fs.mkdir(dirPath, { recursive: true });
  if (result && root) {
    const display = relativeToRoot(root, dirPath);
    if (alreadyExists) {
      result.skipped.push(display);
    } else {
      result.created.push(display);
    }
  }
}

export async function writeFileIfMissing(
  filePath: string,
  content: string,
  result?: EnsureResult,
  root?: string
): Promise<"created" | "skipped"> {
  if (root && (await fs.lstat(filePath).catch(() => null))?.isSymbolicLink()) await assertStaysInProject(filePath, root);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const display = root ? relativeToRoot(root, filePath) : filePath;
  if (await pathExists(filePath)) {
    result?.skipped.push(display);
    return "skipped";
  }
  await fs.writeFile(filePath, content, "utf8");
  result?.created.push(display);
  return "created";
}

/**
 * Git rules for .soturail/ itself, so the user's own .gitignore is never edited.
 * Deny by default: raw logs, evidence, snapshots, caches, indexes, metrics, candidates and any
 * future directory stay local; only reviewable project configuration is versionable.
 */
export const WORKSPACE_GITIGNORE = [
  "# Generated by SotuRail. Runtime state is local and may contain secrets (raw logs, snapshots).",
  "# Only reviewable project configuration is versionable. Edit freely; SotuRail never overwrites this file.",
  "/*",
  "!/.gitignore",
  "!/config/",
  "/config/*",
  "!/config/config.json",
  "!/contracts/",
  "!/rules/",
  "!/skills/",
  "!/specs/",
  ""
].join("\n");

export async function ensureWorkspace(root = process.cwd()): Promise<EnsureResult> {
  const paths = getWorkspacePaths(root);
  const result: EnsureResult = { created: [], skipped: [] };
  const dirs = [
    paths.workspace,
    paths.configDir,
    paths.rawDir,
    paths.indexesDir,
    paths.memoryDir,
    paths.specsDir,
    paths.metricsDir,
    paths.cacheDir,
    paths.dedupeDir,
    paths.hooksDir,
    paths.rulesDir,
    paths.rulesValidatorsDir,
    paths.skillsDir,
    paths.exportsDir,
    paths.skillExportsDir,
    paths.hookExportsDir,
    paths.agentExportsDir,
    paths.mcpExportsDir,
    paths.contextDir,
    paths.contextSelectionsDir,
    paths.candidatesDir,
    paths.contextOffloadDir,
    paths.contextRolePacksDir,
    paths.harnessDir,
    paths.harnessContractsDir,
    paths.stateDir,
    paths.knowledgeDir,
    paths.evidenceDir,
    paths.taskletsDir,
    paths.evalsDir,
    paths.policyDir,
    paths.fsDir,
    paths.fsSnapshotsDir,
    paths.runsDir,
    paths.reportsDir,
    paths.workflowsDir,
    paths.workflowTemplatesDir,
    paths.worktreesDir,
    paths.diagramsDir,
    paths.brainDir,
    paths.brainExportsDir,
    paths.brainSpecsDir,
    paths.artifactsDir,
    paths.capabilitiesDir,
    paths.contractsDir,
    paths.localIndexDir,
    paths.migrationsDir,
    paths.outcomesDir,
    paths.receiptsDir
  ];

  for (const dir of dirs) {
    if ((await fs.lstat(dir).catch(() => null))?.isSymbolicLink()) await assertStaysInProject(dir, root);
    await ensureDir(dir, result, paths.root);
  }

  await writeFileIfMissing(paths.configFile, `${JSON.stringify(defaultConfig, null, 2)}\n`, result, paths.root);
  await writeFileIfMissing(path.join(paths.workspace, ".gitignore"), WORKSPACE_GITIGNORE, result, paths.root);
  await writeFileIfMissing(paths.rawIndex, "", result, paths.root);
  await writeFileIfMissing(paths.memoryFile, "", result, paths.root);
  await writeFileIfMissing(paths.memoryRecordsFile, "", result, paths.root);
  await writeFileIfMissing(paths.memoryConsolidatedFile, "", result, paths.root);
  await writeFileIfMissing(paths.memoryPendingFile, "", result, paths.root);
  await writeFileIfMissing(paths.memoryApprovedFile, "", result, paths.root);
  await writeFileIfMissing(paths.harnessFailuresFile, "", result, paths.root);
  await writeFileIfMissing(paths.policyQueueFile, "", result, paths.root);
  await writeFileIfMissing(paths.policyDecisionsFile, "", result, paths.root);
  await writeFileIfMissing(paths.brainClaimsFile, "", result, paths.root);
  await writeFileIfMissing(paths.brainDecisionsFile, "", result, paths.root);
  await writeFileIfMissing(paths.brainBugsFile, "", result, paths.root);
  await writeFileIfMissing(paths.brainGapsFile, "", result, paths.root);
  await writeFileIfMissing(paths.brainRulesFile, "", result, paths.root);
  await writeFileIfMissing(paths.brainStaleEventsFile, "", result, paths.root);
  await writeFileIfMissing(paths.metricsFile, "", result, paths.root);
  await writeFileIfMissing(paths.cacheBlocks, "", result, paths.root);
  await writeFileIfMissing(paths.dedupeIndex, "", result, paths.root);
  return result;
}

export async function loadConfig(root = process.cwd()): Promise<SotuRailConfig> {
  const paths = getWorkspacePaths(root);
  try {
    const raw = await fs.readFile(paths.configFile, "utf8");
    return ConfigSchema.parse(JSON.parse(raw));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return defaultConfig;
    }
    throw error;
  }
}

export async function validateConfigFile(root = process.cwd()): Promise<{ ok: boolean; message: string }> {
  const paths = getWorkspacePaths(root);
  try {
    const raw = await fs.readFile(paths.configFile, "utf8");
    ConfigSchema.parse(JSON.parse(raw));
    return { ok: true, message: "config.json is valid" };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}

export async function appendJsonl(filePath: string, value: unknown): Promise<void> {
  await artifactStore.appendJsonl(filePath, value);
}

export async function appendJsonlAll(filePath: string, values: readonly unknown[]): Promise<void> {
  await artifactStore.appendJsonlAll(filePath, values);
}

/** Append the records whose id is not stored yet; returns how many were added. */
export async function appendNewRecords<T extends { id: string }>(filePath: string, records: readonly T[]): Promise<number> {
  const known = new Set((await readJsonl<T>(filePath)).map((record) => record.id));
  const added = records.filter((record) => !known.has(record.id) && known.add(record.id));
  await appendJsonlAll(filePath, added);
  return added.length;
}

export async function readJsonl<T>(filePath: string): Promise<T[]> {
  try {
    const result = await artifactStore.readJsonl<T>(filePath);
    if (result.corruptLine !== undefined) throw new Error(`Corrupt JSONL at ${filePath}:${result.corruptLine}`);
    return result.records;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

export async function writeJson(filePath: string, value: unknown): Promise<void> {
  await artifactStore.writeJson(filePath, value);
}
