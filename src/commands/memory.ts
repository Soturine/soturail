import { readApprovedMemory } from "../core/approved-memory.js";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Command } from "commander";
import { appendJsonl, ensureWorkspace, getWorkspacePaths, readJsonl } from "../core/config.js";
import { getCurrentGitCommit, hashFile } from "../core/git.js";
import { redactText } from "../core/report-redaction.js";
import { WorkspaceGuard } from "../core/workspace-guard.js";
import {
  captureMemoryFromFile,
  consolidateMemory,
  memoryRailDoctor,
  recallMemory,
  rememberMemory,
  renderRecall
} from "../core/memory-rail.js";

export interface MemoryRecord {
  timestamp: string;
  git_commit: string | null;
  content: string;
  scope?: string;
  file_hash?: string;
}

export interface MemoryAddOptions {
  file?: string;
  source?: "manual" | "agent" | "import";
}

export interface PendingMemoryRecord {
  id: string;
  created_at: string;
  git_commit: string | null;
  text: string;
  source: "manual" | "agent" | "import";
  file_hashes?: Record<string, string>;
  status: "pending" | "rejected";
}

export interface ApprovedMemoryRecord {
  id: string;
  created_at: string;
  approved_at: string;
  git_commit: string | null;
  text: string;
  source: "manual" | "agent" | "import";
  file_hashes?: Record<string, string>;
  stale?: boolean;
  status: "approved";
}

export async function addMemory(content: string, options: MemoryAddOptions = {}, root = process.cwd()): Promise<MemoryRecord> {
  await ensureWorkspace(root);
  const paths = getWorkspacePaths(root);
  const record: MemoryRecord = {
    timestamp: new Date().toISOString(),
    git_commit: await getCurrentGitCommit(root),
    content: redactText(content).text
  };

  if (options.file) {
    const scope = await fileScope(root, options.file);
    const digest = await hashFile(scope.absolute);
    record.scope = scope.relative;
    if (digest) {
      record.file_hash = digest;
    }
  }

  await appendJsonl(paths.memoryFile, record);
  return record;
}

function memoryId(text: string): string {
  let hash = 0;
  for (const char of `${text}${Date.now()}`) {
    hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
  }
  return `mem_${Math.abs(hash).toString(36)}`;
}

async function fileHashes(root: string, file?: string): Promise<Record<string, string> | undefined> {
  if (!file) {
    return undefined;
  }
  const scope = await fileScope(root, file);
  const digest = await hashFile(scope.absolute);
  return digest ? { [scope.relative]: digest } : undefined;
}

/** A memory may be scoped to a file that does not exist yet, but never to one outside the project. */
async function fileScope(root: string, file: string): Promise<{ absolute: string; relative: string }> {
  const guard = new WorkspaceGuard(root);
  const absolute = await guard.assertAllowedRead(file, { mustExist: false });
  return { absolute, relative: await guard.projectRelative(absolute) };
}

export async function proposeMemory(text: string, options: MemoryAddOptions = {}, root = process.cwd()): Promise<PendingMemoryRecord> {
  await ensureWorkspace(root);
  const paths = getWorkspacePaths(root);
  const record: PendingMemoryRecord = {
    id: memoryId(text),
    created_at: new Date().toISOString(),
    git_commit: await getCurrentGitCommit(root),
    text: redactText(text).text,
    source: options.source ?? "manual",
    status: "pending"
  };
  const hashes = await fileHashes(root, options.file);
  if (hashes) {
    record.file_hashes = hashes;
  }
  await appendJsonl(paths.memoryPendingFile, record);
  return record;
}

export async function approveMemory(id: string, root = process.cwd()): Promise<ApprovedMemoryRecord> {
  await ensureWorkspace(root);
  const paths = getWorkspacePaths(root);
  const pending = await readJsonl<PendingMemoryRecord>(paths.memoryPendingFile);
  const record = pending.find((item) => item.id === id && item.status === "pending");
  if (!record) {
    throw new Error(`Pending memory ${id} not found.`);
  }
  const approved: ApprovedMemoryRecord = {
    id: record.id,
    created_at: record.created_at,
    approved_at: new Date().toISOString(),
    git_commit: record.git_commit,
    text: record.text,
    source: record.source,
    status: "approved"
  };
  if (record.file_hashes) {
    approved.file_hashes = record.file_hashes;
  }
  // approved.jsonl is the only approved-memory store; no mirror into the free-form log.
  await appendJsonl(paths.memoryApprovedFile, approved);
  return approved;
}

export async function rejectMemory(id: string, root = process.cwd()): Promise<string> {
  await ensureWorkspace(root);
  const paths = getWorkspacePaths(root);
  const pending = await readJsonl<PendingMemoryRecord>(paths.memoryPendingFile);
  let found = false;
  const next = pending.map((item) => {
    if (item.id === id) {
      found = true;
      return { ...item, status: "rejected" as const };
    }
    return item;
  });
  await fs.writeFile(paths.memoryPendingFile, next.map((item) => JSON.stringify(item)).join("\n") + "\n", "utf8");
  if (!found) {
    throw new Error(`Pending memory ${id} not found.`);
  }
  return `Rejected memory ${id}\n`;
}

export async function listMemory(kind: "pending" | "approved", root = process.cwd()): Promise<string> {
  const paths = getWorkspacePaths(root);
  if (kind === "pending") {
    const records = (await readJsonl<PendingMemoryRecord>(paths.memoryPendingFile)).filter((item) => item.status === "pending");
    return records.length > 0 ? redactText(`${records.map((item) => `${item.id} ${item.text}`).join("\n")}\n`).text : "No pending memory.\n";
  }
  const records = await readJsonl<ApprovedMemoryRecord>(paths.memoryApprovedFile);
  return records.length > 0 ? redactText(`${records.map((item) => `${item.id}${item.stale ? " [stale]" : ""} ${item.text}`).join("\n")}\n`).text : "No approved memory.\n";
}

export async function pruneStaleMemory(root = process.cwd()): Promise<string> {
  const paths = getWorkspacePaths(root);
  const approved = await readJsonl<ApprovedMemoryRecord>(paths.memoryApprovedFile);
  let staleCount = 0;
  const next: ApprovedMemoryRecord[] = [];
  for (const record of approved) {
    let stale = false;
    for (const [file, expected] of Object.entries(record.file_hashes ?? {})) {
      const actual = await hashFile(path.resolve(root, file));
      if (actual && actual !== expected) {
        stale = true;
      }
    }
    if (stale) {
      staleCount += 1;
      next.push({ ...record, stale: true });
    } else {
      next.push(record);
    }
  }
  await fs.writeFile(paths.memoryApprovedFile, next.map((item) => JSON.stringify(item)).join("\n") + (next.length > 0 ? "\n" : ""), "utf8");
  return `Marked stale approved memory entries: ${staleCount}\n`;
}

export async function searchMemory(term: string, root = process.cwd()): Promise<string[]> {
  const paths = getWorkspacePaths(root);
  const needle = term.toLowerCase();
  let raw = "";
  try {
    raw = await fs.readFile(paths.memoryFile, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  // Pre-v1.6 approval mirror lines are superseded by the canonical approved store.
  const logLines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0 && !isApprovalMirror(line));
  const approvedLines = (await readApprovedMemory(root, { includeStale: true })).map((record) => JSON.stringify({ ...record, content: `[approved] ${record.text}`, approved: true }));
  // Versions before 1.8.1 stored the text as it was typed.
  return [...logLines, ...approvedLines].map((line) => redactText(line).text).filter((line) => line.toLowerCase().includes(needle));
}

function isApprovalMirror(line: string): boolean {
  try {
    return (JSON.parse(line) as { approved?: unknown }).approved === true;
  } catch {
    return false;
  }
}

export function registerMemoryCommand(program: Command): void {
  const memory = program.command("memory").description("Manage local Git-linked memory records.");

  memory
    .command("remember")
    .description("Remember an approved local fact or decision.")
    .argument("<text>", "Decision or fact")
    .option("--tag <tag>", "Repeatable memory tag", collectValues, [])
    .option("--source <source>", "manual, agent, import, or local note", "manual")
    .action(async (text: string, options: { tag: string[]; source: string }) => {
      const record = await rememberMemory(text, { tags: options.tag, source: options.source });
      process.stdout.write(`Memory remembered: ${record.id}\nsource: ${record.source}\ntags: ${record.tags.join(", ") || "none"}\nprivacy: ${record.privacy}\n`);
    });

  memory
    .command("recall")
    .description("Recall local memory using deterministic keyword scoring.")
    .argument("<query>", "Recall query")
    .option("--limit <count>", "Maximum matches", "5")
    .action(async (query: string, options: { limit: string }) => {
      process.stdout.write(renderRecall(await recallMemory(query, Number.parseInt(options.limit, 10) || 5)));
    });

  memory
    .command("capture")
    .description("Capture a small local text/markdown file into memory without inventing facts.")
    .requiredOption("--from-file <file>", "Local file to summarize into memory")
    .option("--tag <tag>", "Repeatable memory tag", collectValues, [])
    .option("--source <source>", "memory source label", "import")
    .action(async (options: { fromFile: string; tag: string[]; source: string }) => {
      const record = await captureMemoryFromFile(options.fromFile, { tags: options.tag, source: options.source });
      process.stdout.write(`Memory captured: ${record.id}\nfile: ${record.filePath ?? options.fromFile}\nprivacy: ${record.privacy}\n`);
    });

  memory.command("consolidate").description("Deduplicate local memory records into consolidated.jsonl.").action(async () => {
    const result = await consolidateMemory();
    process.stdout.write(`Memory consolidated\nbefore: ${result.before}\nafter: ${result.after}\nduplicates_removed: ${result.duplicatesRemoved}\npath: ${path.normalize(path.relative(process.cwd(), result.path))}\n`);
  });

  memory.command("doctor").description("Check local Memory Rail storage and export safety.").action(async () => {
    process.stdout.write(await memoryRailDoctor());
  });

  memory
    .command("add")
    .description("Append a local memory JSONL record.")
    .argument("<content>", "Memory content")
    .option("--file <path>", "Optional file scope to hash and link")
    .action(async (content: string, options: MemoryAddOptions) => {
      const record = await addMemory(content, options);
      process.stdout.write(`Memory added at ${record.timestamp}\n`);
    });

  memory
    .command("search")
    .description("Search local memory JSONL records by string.")
    .argument("<term>", "Search term")
    .action(async (term: string) => {
      const matches = await searchMemory(term);
      process.stdout.write(matches.length > 0 ? `${matches.join("\n")}\n` : "No memory records matched.\n");
    });

  memory.command("propose").description("Create a pending memory record.").argument("<text>", "Memory text").option("--file <path>", "Optional file scope").option("--source <source>", "manual, agent, or import", "manual").action(async (text: string, options: MemoryAddOptions) => {
    const record = await proposeMemory(text, options);
    process.stdout.write(`Proposed memory ${record.id}\n`);
  });

  memory.command("approve").description("Approve a pending memory record.").argument("<id>", "Memory id").action(async (id: string) => {
    const record = await approveMemory(id);
    process.stdout.write(`Approved memory ${record.id}\n`);
  });

  memory.command("reject").description("Reject a pending memory record.").argument("<id>", "Memory id").action(async (id: string) => {
    process.stdout.write(await rejectMemory(id));
  });

  memory.command("list").description("List pending or approved memory.").option("--pending", "List pending memory").option("--approved", "List approved memory").action(async (options: { pending?: boolean; approved?: boolean }) => {
    process.stdout.write(await listMemory(options.approved ? "approved" : "pending"));
  });

  memory.command("prune").description("Mark approved memory stale when linked file hashes changed.").option("--stale", "Prune stale entries").action(async () => {
    process.stdout.write(await pruneStaleMemory());
  });
}

function collectValues(value: string, previous: string[]): string[] {
  previous.push(value);
  return previous;
}
