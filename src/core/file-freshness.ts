import { promises as fs } from "node:fs";
import path from "node:path";
import { sha256Text } from "./rail-utils.js";

export type FileState = "current" | "changed" | "deleted";

/**
 * Whether a file still has the content that a stored hash was taken from. Git can rewrite the line endings on
 * checkout; that alone is not a change.
 */
export async function fileState(root: string, file: string, expected: string): Promise<FileState> {
  let content: Buffer;
  try {
    content = await fs.readFile(path.resolve(root, file));
  } catch {
    return "deleted";
  }
  if (sha256Text(content) === expected) return "current";
  const unix = content.toString("latin1").replace(/\r\n/g, "\n");
  return [unix, unix.replace(/\n/g, "\r\n")].some((text) => sha256Text(Buffer.from(text, "latin1")) === expected) ? "current" : "changed";
}

/** The first linked file that is no longer the same, or null when all are. */
export async function firstOutdated(root: string, hashes: Record<string, string> | undefined): Promise<{ file: string; state: FileState } | null> {
  for (const [file, expected] of Object.entries(hashes ?? {})) {
    const state = await fileState(root, file, expected);
    if (state !== "current") return { file, state };
  }
  return null;
}
