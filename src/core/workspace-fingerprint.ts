import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { gitStatus, gitWorkTree, hashFile, isRuntimeState, runGit, type GitStatusEntry } from "./git.js";

export interface WorkspaceFingerprint {
  schemaVersion: "soturail.workspace-fingerprint.v1";
  fingerprint: string;
  createdAt: string;
  repositoryIdentity: string;
  worktreeIdentity: string;
  branch: string;
  head: string;
  dirty: boolean;
  dirtyDigest: string;
  /**
   * How edits are detected. `git`: porcelain status plus content of dirty files.
   * `content-scan`: no Git work tree, so every workspace file is hashed.
   * `unavailable`: too large to scan, or Git did not answer; the fingerprint is unique per
   * call, so earlier evidence can never look current (fail closed). Not part of the digest.
   */
  freshnessBasis: "git" | "content-scan" | "unavailable";
  relevantFilesDigest: string;
  lockfileDigest: string;
  configurationDigest: string;
  toolchain: {
    node: string;
    platform: string;
    arch: string;
  };
}

export interface FingerprintOptions {
  /** Upper bound for the content scan used when there is no Git work tree. */
  maxScanFiles?: number;
}

const DEFAULT_MAX_SCAN_FILES = 20000;
const MAX_HASHED_BYTES = 10 * 1024 * 1024;

export async function createWorkspaceFingerprint(root = process.cwd(), options: FingerprintOptions = {}): Promise<WorkspaceFingerprint> {
  const resolvedRoot = path.resolve(root);
  const workTree = await gitWorkTree(root);
  const [origin, branchName, headCommit, status] = await Promise.all([
    runGit(root, ["config", "--get", "remote.origin.url"]),
    runGit(root, ["branch", "--show-current"]),
    runGit(root, ["rev-parse", "HEAD"]),
    workTree ? gitStatus(root, workTree) : null
  ]);
  const text = (result: typeof origin, fallback: string) => result.ok ? result.stdout.trim() : fallback;
  const head = text(headCommit, "UNAVAILABLE");
  const branch = text(branchName, "DETACHED");
  const headUnknown = !headCommit.ok && headCommit.failure === "unavailable";
  const relevantFiles = ["package.json", "package-lock.json", "native/soturail-native/Cargo.toml", ".soturail/config/config.json"];
  const relevantFilesDigest = await digestFiles(resolvedRoot, relevantFiles);
  const lockfileDigest = await digestFiles(resolvedRoot, ["package-lock.json", "pnpm-lock.yaml", "yarn.lock", "Cargo.lock"]);
  const configurationDigest = await digestFiles(resolvedRoot, ["package.json", "tsconfig.json", ".soturail/config/config.json"]);
  // Without a Git work tree there is no status to read, so every file is hashed. A work tree
  // whose status or HEAD cannot be read is not clean: it is unknown.
  const maxFiles = options.maxScanFiles ?? DEFAULT_MAX_SCAN_FILES;
  // Own state is excluded, but `.soturail/config/config.json` stays bound through `configurationDigest`.
  const dirtyEntries = status?.filter((entry) => !isRuntimeState(entry.path)) ?? null;
  const content = !workTree
    ? await digestWorkspaceContent(resolvedRoot, maxFiles)
    : dirtyEntries === null || headUnknown
      ? null
      : await digestDirtyState(resolvedRoot, dirtyEntries, maxFiles);
  const freshnessBasis: WorkspaceFingerprint["freshnessBasis"] = content === null ? "unavailable" : workTree ? "git" : "content-scan";
  const dirtyDigest = content ?? `unavailable:${randomUUID()}`;
  const stable = {
    repositoryIdentity: sanitizeRepositoryIdentity(text(origin, "UNKNOWN")),
    worktreeIdentity: normalizePath(workTree?.topLevel ?? resolvedRoot),
    branch: branch || "DETACHED",
    head,
    dirty: freshnessBasis === "git" ? (dirtyEntries ?? []).length > 0 : true,
    dirtyDigest,
    relevantFilesDigest,
    lockfileDigest,
    configurationDigest,
    toolchain: { node: process.version, platform: process.platform, arch: process.arch }
  };
  return {
    schemaVersion: "soturail.workspace-fingerprint.v1",
    fingerprint: sha256(JSON.stringify(stable)),
    createdAt: new Date().toISOString(),
    ...stable,
    freshnessBasis
  };
}

async function digestDirtyState(root: string, entries: GitStatusEntry[], maxFiles: number): Promise<string | null> {
  const status = entries.map((entry) => `${entry.code} ${entry.repoPath}\0${entry.fromRepoPath ? `${entry.fromRepoPath}\0` : ""}`).join("");
  const files = entries.filter((entry) => !ignored(entry.path)).sort((left, right) => left.repoPath < right.repoPath ? -1 : left.repoPath > right.repoPath ? 1 : 0);
  const parts = await mapLimit(files, async (entry) => {
    const digest = await contentIdentity(path.resolve(root, entry.path), maxFiles);
    return digest === null ? null : `${normalizePath(entry.repoPath)}:${digest}`;
  });
  return parts.includes(null) ? null : sha256([status, ...parts].join("\0"));
}

/** Identity of one dirty path; null when a dirty directory (submodule, nested repository) is too large to scan. */
async function contentIdentity(absolute: string, maxFiles: number): Promise<string | null> {
  const stat = await fs.stat(absolute).catch(() => null);
  if (stat?.isDirectory()) return digestWorkspaceContent(absolute, maxFiles);
  if (!stat?.isFile()) return "missing";
  // Large files are identified by size and mtime: cheaper than hashing, and a touch only costs a re-check.
  if (stat.size > MAX_HASHED_BYTES) return `size:${stat.size}:${stat.mtimeMs}`;
  return await hashFile(absolute) ?? `unreadable:${stat.size}:${stat.mtimeMs}`;
}

async function digestWorkspaceContent(root: string, maxFiles: number): Promise<string | null> {
  const files: string[] = [];
  const pending = [""];
  while (pending.length > 0) {
    const relativeDir = pending.pop() as string;
    const entries = await fs.readdir(path.join(root, relativeDir), { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      const relative = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;
      if (ignored(relative) || isRuntimeState(relative)) continue;
      if (entry.isDirectory()) pending.push(relative);
      else if (entry.isFile()) files.push(relative);
      if (files.length > maxFiles) return null;
    }
  }
  const parts = await mapLimit(files, async (relative) => `${relative}:${await contentIdentity(path.join(root, relative), maxFiles)}`);
  return sha256(parts.sort().join("\0"));
}

async function mapLimit<T, R>(items: T[], worker: (item: T) => Promise<R>, limit = 16): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index] as T);
    }
  }));
  return results;
}

async function digestFiles(root: string, files: string[]): Promise<string> {
  const parts: string[] = [];
  for (const relative of files.sort()) {
    const content = await fs.readFile(path.join(root, relative)).catch(() => null);
    parts.push(`${normalizePath(relative)}:${content ? sha256(content) : "MISSING"}`);
  }
  return sha256(parts.join("\n"));
}

function sanitizeRepositoryIdentity(value: string): string {
  return value.replace(/:\/\/[^/@\s]+@/g, "://[REDACTED]@").replace(/^git@([^:]+):/, "ssh://$1/");
}

function ignored(relative: string): boolean {
  return /^(?:\.git|node_modules|dist|native[\\/]target|\.soturail[\\/](?:raw|index))(?:[\\/]|$)/i.test(relative);
}

function normalizePath(value: string): string {
  return path.normalize(value).replace(/\\/g, "/");
}

function sha256(value: string | Buffer): string {
  return createHash("sha256").update(value).digest("hex");
}
