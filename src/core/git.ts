import { execFile } from "node:child_process";
import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

// One owner for Git facts. A failed Git call is reported as a failure and never as
// "no changes": an empty list would make edited workspaces look clean.

export type GitResult =
  | { ok: true; stdout: string }
  /** `exit`: Git answered with an error. `unavailable`: no answer (missing binary, timeout, output overflow). */
  | { ok: false; failure: "exit" | "unavailable" };

export interface GitWorkTree {
  topLevel: string;
  /** Project root relative to the repository root, e.g. `packages/app/`; empty at the top level. */
  prefix: string;
}

export interface GitStatusEntry {
  /** Two-letter porcelain code. */
  code: string;
  /** Repository-relative path, exactly as Git reports it. */
  repoPath: string;
  /** Previous repository-relative path of a rename or copy. */
  fromRepoPath?: string;
  /** Project-relative POSIX path; starts with `../` when the file is outside the project directory. */
  path: string;
  deleted: boolean;
}

export interface GitStatus {
  /** Current commit; null before the first commit. */
  head: string | null;
  /** Current branch; null when detached. */
  branch: string | null;
  entries: GitStatusEntry[];
}

export async function runGit(root: string, args: string[], timeoutMs = 5000): Promise<GitResult> {
  try {
    const { stdout } = await execFileAsync("git", args, { cwd: root, timeout: timeoutMs, windowsHide: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    return { ok: true, stdout };
  } catch (error) {
    return { ok: false, failure: typeof (error as { code?: unknown }).code === "number" ? "exit" : "unavailable" };
  }
}

export async function gitWorkTree(root: string): Promise<GitWorkTree | null> {
  const result = await runGit(root, ["rev-parse", "--is-inside-work-tree", "--show-prefix", "--show-toplevel"]);
  if (!result.ok) return null;
  const [inside, prefix = "", topLevel = ""] = result.stdout.split(/\r?\n/);
  return inside === "true" && topLevel ? { topLevel, prefix } : null;
}

/** Translate a repository-relative path; Git reports those even when run in a subdirectory. */
export function toProjectPath(workTree: GitWorkTree, repoPath: string): string {
  return path.posix.relative(`/${workTree.prefix}`, `/${repoPath}`);
}

/**
 * SotuRail's own state (raw logs, evidence, metrics, contracts) is not part of the change being
 * worked on. `soturail init` does not gitignore all of `.soturail/`, so without this every
 * recorded run would change the workspace it was just bound to. The same holds for the state of
 * other packages in a monorepo.
 */
export function isRuntimeState(projectPath: string): boolean {
  return /(?:^|[\\/])\.soturail(?:[\\/]|$)/i.test(projectPath);
}

/**
 * Working-tree status of the whole repository, or null when Git could not provide it.
 * One porcelain v2 call returns HEAD, branch and entries, so they describe the same moment.
 */
export async function gitStatus(root: string, workTree: GitWorkTree): Promise<GitStatus | null> {
  const result = await runGit(root, ["status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all"], 30000);
  if (!result.ok) return null;
  const tokens = result.stdout.split("\0");
  const status: GitStatus = { head: null, branch: null, entries: [] };
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index] ?? "";
    const header = /^# branch\.(oid|head) (.*)$/.exec(token);
    if (header) {
      // "(initial)" and "(detached)" mean there is no commit or no branch.
      const value = header[2] && !/^\((?:initial|detached)\)$/.test(header[2]) ? header[2] : null;
      if (header[1] === "oid") status.head = value;
      else status.branch = value;
      continue;
    }
    // Fields before the path: ordinary "1", renamed or copied "2", unmerged "u", untracked "?".
    const fields = { "1": 8, "2": 9, u: 10, "?": 1 }[token[0] ?? ""];
    if (fields === undefined) continue;
    const parts = token.split(" ");
    const repoPath = parts.slice(fields).join(" ");
    const code = token[0] === "?" ? "??" : (parts[1] ?? "").replace(/\./g, " ");
    const fromRepoPath = token[0] === "2" ? tokens[index += 1] : undefined;
    status.entries.push({ code, repoPath, ...(fromRepoPath ? { fromRepoPath } : {}), path: toProjectPath(workTree, repoPath), deleted: code[1] === "D" || code === "D " });
  }
  return status;
}

/** Changed project files, without SotuRail's own state; null when Git facts are unavailable (including outside a work tree). */
export async function gitChangedFiles(root: string): Promise<GitStatusEntry[] | null> {
  const workTree = await gitWorkTree(root);
  const status = workTree ? await gitStatus(root, workTree) : null;
  return status?.entries.filter((entry) => !isRuntimeState(entry.path)) ?? null;
}

/** Project files Git tracks or would track, relative to `root`; null when Git cannot answer. */
export async function gitProjectFiles(root: string): Promise<string[] | null> {
  // Git lists submodule files only for tracked content, so untracked files need their own call.
  const [tracked, untracked] = await Promise.all([
    runGit(root, ["ls-files", "--cached", "--recurse-submodules", "-z"], 30000),
    runGit(root, ["ls-files", "--others", "--exclude-standard", "-z"], 30000)
  ]);
  return tracked.ok && untracked.ok ? `${tracked.stdout}\0${untracked.stdout}`.split("\0").filter(Boolean) : null;
}

export async function getCurrentGitCommit(root = process.cwd()): Promise<string | null> {
  const result = await runGit(root, ["rev-parse", "HEAD"]);
  return result.ok ? result.stdout.trim() || null : null;
}

export async function hashFile(filePath: string): Promise<string | null> {
  try {
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(filePath)) hash.update(chunk as Buffer);
    return hash.digest("hex");
  } catch {
    return null;
  }
}
