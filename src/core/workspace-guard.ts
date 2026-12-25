import { promises as fs } from "node:fs";
import path from "node:path";

export type SensitivePathKind = "normal" | "soturail-state" | "raw-log" | "secret" | "vcs-internal";

export interface ResolvePathOptions {
  mustExist?: boolean;
  allowAbsolute?: boolean;
}

export interface PathAccessOptions extends ResolvePathOptions {
  allowRaw?: boolean;
  allowSecrets?: boolean;
  allowVcsInternals?: boolean;
}

const RESERVED_WINDOWS_NAME = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i;

/**
 * Validate an identifier that becomes a file or directory name inside a SotuRail store.
 * Unicode names are allowed; anything that could change directory, address an alternate
 * data stream or name a device is refused on every platform.
 */
export function assertArtifactId(id: string, label = "artifact id"): string {
  if (!id || id.length > 200 || /[\\/:*?"<>|\x00-\x1f]/.test(id) || /^\.+$/.test(id) || /[. ]$/.test(id) || RESERVED_WINDOWS_NAME.test(id)) {
    throw new Error(`Invalid ${label}: expected a plain identifier without path separators or reserved characters.`);
  }
  return id;
}

/**
 * A file that SotuRail itself chose to write, such as .claude/settings.json, still leaves the project
 * when the repository contains a link at that place. A cloned repository can contain one.
 */
export async function assertStaysInProject(target: string, root = process.cwd()): Promise<void> {
  const label = path.relative(path.resolve(root), path.resolve(target)).split(path.sep).join("/");
  await new WorkspaceGuard(root).realpathAndVerify(target, path.resolve(root), false, label).catch((error: Error) => {
    if (!error.message.startsWith("Path escapes allowed boundary")) throw error;
    throw new Error(`${label} is, or is inside, a link to a location outside the project. Nothing was written there. Remove the link to continue.`);
  });
}

export interface ProjectFile {
  absolute: string;
  /** Project-relative POSIX path. */
  relative: string;
  content: Buffer;
}

/** Read a caller-named project file: inside the project, not a raw log, secret file or Git internal. */
export async function readProjectFile(input: string, root = process.cwd()): Promise<ProjectFile> {
  const guard = new WorkspaceGuard(root);
  const absolute = await guard.assertAllowedRead(input);
  return { absolute, relative: await guard.projectRelative(absolute), content: await fs.readFile(absolute) };
}

export class WorkspaceGuard {
  readonly projectRoot: string;
  readonly workspaceRoot: string;
  private canonicalProjectRoot?: string;
  private canonicalWorkspaceRoot?: string;

  constructor(projectRoot = process.cwd(), workspaceDir = ".soturail") {
    this.projectRoot = path.resolve(projectRoot);
    this.workspaceRoot = path.resolve(this.projectRoot, workspaceDir);
  }

  async resolveProjectPath(input: string, options: ResolvePathOptions = {}): Promise<string> {
    return this.resolveInside(this.projectRoot, input, options);
  }

  async resolveWorkspacePath(input: string, options: ResolvePathOptions = {}): Promise<string> {
    return this.resolveInside(this.workspaceRoot, input, options);
  }

  async realpathAndVerify(inputPath: string, boundary = this.projectRoot, mustExist = true, label = path.basename(inputPath)): Promise<string> {
    const resolved = path.resolve(inputPath);
    const canonicalBoundary = await this.canonicalBoundary(boundary);
    if (!isInside(boundary, resolved) && !isInside(canonicalBoundary, resolved)) {
      throw new Error(`Path escapes allowed boundary: ${label}`);
    }
    const canonicalTarget = await canonicalizeTarget(resolved, mustExist, label);
    this.assertInside(canonicalBoundary, canonicalTarget, label);
    return canonicalTarget;
  }

  // Errors reach MCP clients: name the path as the caller wrote it, not where it resolves.
  assertInside(boundary: string, target: string, label = path.basename(target)): void {
    if (!isInside(boundary, target)) {
      throw new Error(`Path escapes allowed boundary: ${label}`);
    }
  }

  /**
   * POSIX path of a canonical target relative to the canonical project root.
   * Guarded paths are canonical (macOS /var -> /private/var, Windows 8.3 names),
   * so relativizing against the lexical root would produce "../../..." paths.
   */
  async projectRelative(target: string): Promise<string> {
    const canonicalRoot = await this.canonicalBoundary(this.projectRoot);
    const canonicalTarget = await canonicalizeTarget(path.resolve(target), false);
    return path.relative(canonicalRoot, canonicalTarget).split(path.sep).join("/") || ".";
  }

  /** Whether a target (existing or not) is inside the SotuRail workspace, compared canonically. */
  async isInsideWorkspace(target: string): Promise<boolean> {
    const canonicalWorkspace = await this.canonicalBoundary(this.workspaceRoot);
    return isInside(canonicalWorkspace, await canonicalizeTarget(path.resolve(target), false));
  }

  assertInsideProject(target: string): void {
    this.assertInside(this.projectRoot, target);
  }

  assertInsideWorkspace(target: string): void {
    this.assertInside(this.workspaceRoot, target);
  }

  async assertAllowedRead(input: string, options: PathAccessOptions = {}): Promise<string> {
    const resolved = await this.resolveProjectPath(input, { ...options, mustExist: options.mustExist !== false });
    this.assertSensitivity(resolved, options);
    return resolved;
  }

  async assertAllowedWrite(input: string, options: PathAccessOptions = {}): Promise<string> {
    const resolved = await this.resolveProjectPath(input, { ...options, mustExist: false });
    this.assertSensitivity(resolved, options);
    return resolved;
  }

  classifySensitivePath(target: string): SensitivePathKind {
    const resolved = path.resolve(target);
    const comparisonRoot = this.canonicalProjectRoot && isInside(this.canonicalProjectRoot, resolved)
      ? this.canonicalProjectRoot
      : this.projectRoot;
    const relative = normalizeForComparison(path.relative(comparisonRoot, resolved));
    const segments = relative.split("/").filter(Boolean);
    const basename = (segments.at(-1) ?? "").toLowerCase();
    if (segments.some((segment) => segment.toLowerCase() === ".git")) return "vcs-internal";
    if (segments[0]?.toLowerCase() === ".soturail" && segments[1]?.toLowerCase() === "raw") return "raw-log";
    if (segments[0]?.toLowerCase() === ".soturail") return "soturail-state";
    if (
      basename === ".env"
      || basename.startsWith(".env.")
      || /^\.(?:npmrc|netrc|pypirc|pgpass|git-credentials)$/i.test(basename)
      || /\.(?:pem|key|p12|pfx|jks|keystore)$/i.test(basename)
      || /^(?:id_(?:rsa|dsa|ecdsa|ed25519)|credentials|secrets?)(?:\.|$)/i.test(basename)
    ) return "secret";
    return "normal";
  }

  private async resolveInside(boundary: string, input: string, options: ResolvePathOptions): Promise<string> {
    if (!input || input.includes("\0")) throw new Error("Path must be a non-empty string without NUL bytes.");
    if (path.isAbsolute(input) && options.allowAbsolute === false) throw new Error(`Absolute paths are not allowed: ${input}`);
    const candidate = path.isAbsolute(input) ? path.resolve(input) : path.resolve(boundary, input);
    return this.realpathAndVerify(candidate, boundary, options.mustExist !== false, input);
  }

  private async canonicalBoundary(boundary: string): Promise<string> {
    const resolved = path.resolve(boundary);
    if (samePath(resolved, this.projectRoot)) {
      this.canonicalProjectRoot ??= await fs.realpath(this.projectRoot);
      return this.canonicalProjectRoot;
    }
    if (samePath(resolved, this.workspaceRoot)) {
      this.canonicalWorkspaceRoot ??= await canonicalizeTarget(this.workspaceRoot, false);
      return this.canonicalWorkspaceRoot;
    }
    return canonicalizeTarget(resolved, true);
  }

  private assertSensitivity(target: string, options: PathAccessOptions): void {
    const kind = this.classifySensitivePath(target);
    if (kind === "raw-log" && options.allowRaw !== true) throw new Error("Raw logs require an explicit trusted policy decision.");
    if (kind === "secret" && options.allowSecrets !== true) throw new Error("Probable secret paths are not available through this capability.");
    if (kind === "vcs-internal" && options.allowVcsInternals !== true) throw new Error("Git internals are not available through this capability.");
  }
}

async function canonicalizeTarget(target: string, mustExist: boolean, label = path.basename(target), links = 0): Promise<string> {
  try {
    return path.normalize(await fs.realpath(target));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (mustExist && code === "ENOENT") {
      // Keep the errno code for callers; replace Node's "ENOENT: ... realpath '<path>'" wording.
      throw Object.assign(new Error(`Path not found: ${label}`), { code });
    }
    if (mustExist || code !== "ENOENT") throw error;
  }

  const missing: string[] = [];
  let cursor = path.resolve(target);
  while (true) {
    try {
      const parent = path.normalize(await fs.realpath(cursor));
      return path.join(parent, ...missing.reverse());
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      const parent = path.dirname(cursor);
      // A link to something that does not exist yet: writing here would create that target.
      const link = await fs.readlink(cursor).catch(() => null);
      if (link !== null) {
        if (links >= 40) throw new Error(`Too many links at: ${label}`);
        return canonicalizeTarget(path.join(path.resolve(await fs.realpath(parent), link), ...missing.reverse()), false, label, links + 1);
      }
      if (samePath(parent, cursor)) throw new Error(`Unable to resolve an existing parent for: ${label}`);
      missing.push(path.basename(cursor));
      cursor = parent;
    }
  }
}

function isInside(boundary: string, target: string): boolean {
  const relative = path.relative(path.resolve(boundary), path.resolve(target));
  if (relative === "") return true;
  return !relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative);
}

function samePath(left: string, right: string): boolean {
  const a = normalizeForComparison(path.resolve(left));
  const b = normalizeForComparison(path.resolve(right));
  return a === b;
}

function normalizeForComparison(value: string): string {
  const normalized = path.normalize(value).replace(/\\/g, "/");
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}
