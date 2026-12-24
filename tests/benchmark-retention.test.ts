import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { gunzipSync, gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const exec = promisify(execFile);
const suite = path.resolve("benchmarks/agent-qualification");
const PUBLISHED_RUNS = [
  "candidate-codex-003", "candidate-codex-004", "dogfood-1.6.0", "dogfood-candidate-e732c21", "dogfood-candidate-f672c39",
  "dogfood-npm-1.6.1", "dogfood-release-1.6.1-242999a", "pilot-claude-001", "pilot-claude-haiku-002", "pilot-claude-sonnet-002",
  "pilot-codex-002", "smoke-001", "smoke-codex-001"
];

let root: string;
let harness: { pack(directory: string, archive: string): Bundle; open(archive: string): Bundle; restore(archive: string, directory: string): Bundle };
interface Bundle { omitted: string[]; files: Array<{ path: string; content: string; sha256: string; originalSha256: string; redactions: unknown[] }> }

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-retention-"));
  harness = await import(new URL("../benchmarks/agent-qualification/harness/archive.mjs", import.meta.url).href);
});
afterAll(() => fs.rm(root, { recursive: true, force: true }));

describe("benchmark output retention", () => {
  it("commits no new per-run directories", async () => {
    const { stdout } = await exec("git", ["ls-files", "-z", "--", "results"], { cwd: suite, maxBuffer: 16 * 1024 * 1024 });
    const runs = new Set(stdout.split("\0").map((file) => file.split("/")).filter((parts) => parts.length > 2).map((parts) => parts[1]!));
    expect([...runs].filter((run) => !PUBLISHED_RUNS.includes(run))).toEqual([]);
  });

  it("redacts, restores and never overwrites or accepts altered archives", async () => {
    const run = path.join(root, "run-1");
    await fs.mkdir(path.join(run, "t01"), { recursive: true });
    const canary = `ghp_${"A".repeat(36)}`;
    await fs.writeFile(path.join(run, "run.json"), "{\"ok\":true}\n");
    await fs.writeFile(path.join(run, "t01", "final.md"), `usou ${canary} — concluído\n`);
    await fs.writeFile(path.join(run, "t01", "transcript.jsonl"), canary);
    await fs.mkdir(path.join(run, "t01", "codex-home"));
    await fs.writeFile(path.join(run, "t01", "codex-home", "auth.json"), "{}");
    const archive = path.join(root, "run-1.gz");

    const bundle = harness.pack(run, archive);
    expect(bundle.omitted).toEqual(["t01/codex-home/auth.json", "t01/transcript.jsonl"]);
    expect(gunzipSync(await fs.readFile(archive)).toString()).not.toContain(canary);
    expect(() => harness.pack(run, archive)).toThrow(/EEXIST/);

    harness.restore(archive, path.join(root, "restored"));
    expect(await fs.readFile(path.join(root, "restored", "run.json"), "utf8")).toBe("{\"ok\":true}\n");
    expect(await fs.readFile(path.join(root, "restored", "t01", "final.md"), "utf8")).toContain("— concluído");
    expect(() => harness.restore(archive, path.join(root, "restored"))).toThrow(/EEXIST/);

    const altered = path.join(root, "altered.gz");
    const edited = structuredClone(bundle);
    edited.files[0]!.content = "{\"ok\":false}\n";
    await fs.writeFile(altered, gzipSync(JSON.stringify(edited)));
    expect(() => harness.open(altered)).toThrow(/Checksum mismatch: run.json/);
  });
});
