import { promises as fs } from "node:fs";
import path from "node:path";
import { hashFile } from "./git.js";
import { redactText } from "./report-redaction.js";
import type { WorkspaceGuard } from "./workspace-guard.js";
import type { DependencyDocument } from "./dependency-docs.js";

// File access and parsing shared by the package ecosystems of dependency-docs.

const MAX_DOCUMENTS = 40;

/** The project directory and its parents inside the repository, nearest first; each ends with `/` except the root, which is empty. */
export function parentDirectories(prefix: string): string[] {
  const segments = prefix.split("/").filter(Boolean);
  return Array.from({ length: segments.length + 1 }, (_, index) => segments.slice(0, segments.length - index).map((segment) => `${segment}/`).join(""));
}

/** Hash the files that exist. The guard keeps every path inside the repository, whatever the package declares. */
export async function describeDocuments(guard: WorkspaceGuard, prefix: string, found: Array<{ file: string; kind: DependencyDocument["kind"] }>): Promise<{ documents: DependencyDocument[]; omitted: number }> {
  const documents: DependencyDocument[] = [];
  for (const item of found.slice(0, MAX_DOCUMENTS)) {
    const absolute = await guard.assertAllowedRead(item.file).catch(() => null);
    const stat = absolute ? await fs.stat(absolute).catch(() => null) : null;
    const sha256 = absolute && stat?.isFile() ? await hashFile(absolute) : null;
    if (stat && sha256) documents.push({ path: path.posix.relative(prefix, item.file), kind: item.kind, bytes: stat.size, sha256 });
  }
  return { documents, omitted: Math.max(0, found.length - MAX_DOCUMENTS) };
}

export async function listDirectory(guard: WorkspaceGuard, directory: string): Promise<string[]> {
  const absolute = await guard.assertAllowedRead(directory).catch(() => null);
  return absolute ? (await fs.readdir(absolute).catch(() => [] as string[])).sort() : [];
}

/** The only answer of a lockfile, or null with the reason. */
export function singleVersion(versions: string[], file: string, notes: string[]): string | null {
  const unique = [...new Set(versions)];
  if (unique.length === 1) return unique[0] ?? null;
  notes.push(unique.length ? `${file} locks several versions of this package (${unique.join(", ")}); which one applies depends on the platform, the runtime or the package that needs it.` : `${file} has no entry for this package.`);
  return null;
}

/** A declared range can be a Git or registry URL with credentials in it. */
export function safeRange(range: string): string {
  return redactText(range).text.replace(/\/\/[^/@\s]+@/, "//[REDACTED]@");
}

export async function readText(guard: WorkspaceGuard, file: string): Promise<string | null> {
  const absolute = await guard.assertAllowedRead(file).catch(() => null);
  return absolute ? fs.readFile(absolute).then(decode, () => null) : null;
}

/** UTF-8 unless the file says otherwise. `pip freeze > requirements.txt` in Windows PowerShell writes UTF-16. */
function decode(bytes: Buffer): string {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  return new TextDecoder(encoding).decode(bytes);
}

export function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Web form of a declared URL without credentials; null for anything that is not http(s) or a Git host. */
export function publicUrl(value: unknown): string | null {
  const raw = text(value)?.replace(/^git\+/, "").replace(/^git@([^:/]+):/, "https://$1/").replace(/^(?:ssh|git):\/\/(?:git@)?/, "https://").replace(/^github:/, "https://github.com/");
  if (!raw) return null;
  try {
    const url = new URL(/^[\w.-]+\/[\w.-]+$/.test(raw) ? `https://github.com/${raw}` : raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    url.username = "";
    url.password = "";
    return url.href.replace(/\.git$/, "");
  } catch {
    return null;
  }
}
