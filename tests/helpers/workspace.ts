import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { afterEach } from "vitest";

const tempRoots: string[] = [];

export async function tempRoot(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-test-"));
  tempRoots.push(root);
  return root;
}

export async function writeFile(filePath: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, content, "utf8");
}

export function drainedPassThrough(): PassThrough {
  const stream = new PassThrough();
  stream.resume();
  return stream;
}

export async function makeSotuRailLikeFixture(): Promise<string> {
  const root = await tempRoot();
  await writeFile(path.join(root, "package.json"), JSON.stringify({ name: "soturail", version: "0.0.0-test" }));
  await writeFile(path.join(root, "README.md"), "# SotuRail\n");
  await writeFile(path.join(root, "CHANGELOG.md"), "# Changelog\n");
  await writeFile(path.join(root, "ROADMAP.md"), "# Roadmap\n");
  await writeFile(path.join(root, "src", "cli.ts"), "export const cli = true;\n");
  await writeFile(path.join(root, "src", "commands", "index.ts"), "export const command = true;\n");
  await writeFile(path.join(root, "src", "core", "index.ts"), "export const core = true;\n");
  await writeFile(path.join(root, "tests", "fixture.test.ts"), "export const test = true;\n");
  await writeFile(path.join(root, "docs", "usage.md"), "# Usage\n");
  return root;
}

/** Temporary roots are removed after each test of the importing file. */
afterEach(async () => {
  await Promise.all(tempRoots.splice(0).map((root) => fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })));
});
