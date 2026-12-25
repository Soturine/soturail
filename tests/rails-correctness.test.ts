import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addMemory, approveMemory, listMemory, proposeMemory, pruneStaleMemory, rejectMemory, searchMemory } from "../src/commands/memory.js";
import { executeRunCommand } from "../src/commands/run.js";
import { addSpecTask, createSpec, listSpecTasks, markSpecTaskDone } from "../src/commands/spec.js";
import { readApprovedMemory } from "../src/core/approved-memory.js";
import { artifactStore } from "../src/core/artifact-store.js";
import { getWorkspacePaths, readJsonl } from "../src/core/config.js";
import { validateMermaidDiagram } from "../src/core/diagram-validator.js";
import { addFeature, loadFeatureList } from "../src/core/harness-lifecycle.js";
import { compileKnowledge, verifyKnowledge } from "../src/core/knowledge-rail.js";
import { captureMemoryFromFile, recallMemory, rememberMemory, renderRecall } from "../src/core/memory-rail.js";
import { decidePolicyItem, listPolicyQueue, queuePolicyItem } from "../src/core/policy-rail.js";
import { recallBrain, scanBrain, type BrainClaimRecord } from "../src/core/project-brain.js";
import { buildStatus } from "../src/core/status-model.js";
import { reverseGaps } from "../src/core/reverse-specification.js";
import { createWorkflow, listWorkflows, readWorkflow, reviewWorkflow, startWorkflow } from "../src/core/workflow-store.js";

const execFileAsync = promisify(execFile);
let root: string;
const write = async (file: string, content: string): Promise<void> => {
  await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await fs.writeFile(path.join(root, file), content);
};
const git = (...args: string[]) => execFileAsync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "core.autocrlf=false", ...args], { cwd: root, windowsHide: true });

beforeEach(async () => { root = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-rails-")); });
afterEach(async () => { await fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });

describe("workflow", () => {
  it("keeps two workflows with the same title apart", async () => {
    const [first, second] = await Promise.all([createWorkflow("Same title", root), createWorkflow("Same title", root)]);
    expect(first.id).not.toBe(second.id);
    expect(await listWorkflows(root)).toHaveLength(2);
  });

  it("gives a review result only where there is evidence for one", async () => {
    await git("init", "-q");
    await write(".gitignore", ".soturail/\n");
    await write("check.cjs", "process.exitCode = require('node:fs').existsSync('broken') ? 1 : 0;\n");
    await git("add", ".");
    await git("commit", "-qm", "base");
    const { id } = await createWorkflow("Review", root);
    const review = async () => {
      const { report, output } = await reviewWorkflow(id, { all: true }, root);
      return { output, state: (await readWorkflow(id, root)).state, ...Object.fromEntries(report.perspectives.map((item) => [item.name, item.result])) };
    };
    expect(await review()).toMatchObject({ tests: "not_checked", security: "not_checked", docs: "not_checked", release: "not_checked", state: "ready_for_review" });

    await executeRunCommand(["node", "check.cjs"], { summaryOnly: true }, root);
    expect(await review()).toMatchObject({ tests: "pass" });
    await write("later.txt", "changed after the check\n");
    expect(await review()).toMatchObject({ tests: "not_checked" });

    await write("broken", "");
    await write("config.ts", 'export const apiKey = "synthetic-Key-1234567890";\n');
    await executeRunCommand(["node", "check.cjs"], { summaryOnly: true }, root);
    const failed = await review();
    expect(failed).toMatchObject({ tests: "fail", security: "fail", state: "blocked" });
    expect(failed.output).toContain("config.ts");
    expect(failed.output).not.toContain("synthetic-Key");
  });

  it("creates the worktree that --worktree asks for, and none with --dry-run", async () => {
    await git("init", "-q");
    await git("commit", "-qm", "base", "--allow-empty");
    const { id } = await createWorkflow("Isolated", root);
    await startWorkflow(id, { worktree: true, dryRun: true }, root);
    expect((await git("worktree", "list")).stdout.trim().split("\n")).toHaveLength(1);
    await startWorkflow(id, { worktree: true }, root);
    expect((await git("worktree", "list")).stdout.trim().split("\n")).toHaveLength(2);
    expect((await readWorkflow(id, root)).branch).toBe(`soturail/${id}`);
  });
});

describe("memory", () => {
  it("says when the file behind a record changed or was deleted", async () => {
    await write("notes.md", "deploy uses blue green\nsecond line\n");
    await captureMemoryFromFile("notes.md", {}, root);
    await approveMemory((await proposeMemory("deploy approved fact", { file: "notes.md" }, root)).id, root);
    const stale = async () => (await recallMemory("deploy", 5, root)).map((match) => match.outdated !== null);
    expect(await stale()).toEqual([false, false]);

    await write("notes.md", "deploy uses blue green\r\nsecond line\r\n");
    expect(await stale()).toEqual([false, false]);
    expect(await readApprovedMemory(root)).toHaveLength(1);

    await write("notes.md", "deploy is manual\n");
    expect(await stale()).toEqual([true, true]);
    expect(renderRecall(await recallMemory("deploy", 5, root))).toContain("STALE: notes.md was changed");
    expect(await readApprovedMemory(root)).toHaveLength(0);

    await fs.rm(path.join(root, "notes.md"));
    expect(await stale()).toEqual([true, true]);
    expect(await pruneStaleMemory(root)).toContain("entries: 1");
    expect(await listMemory("approved", root)).toContain("[stale]");
  });

  it("finds a record whichever command stored it, and nothing when nothing matches", async () => {
    await rememberMemory("alpha remembered", {}, root);
    await addMemory("alpha added", {}, root);
    await approveMemory((await proposeMemory("alpha approved", {}, root)).id, root);
    expect((await recallMemory("alpha", 9, root)).map((match) => match.record.text).sort()).toEqual(["alpha added", "alpha approved", "alpha remembered"]);
    expect(await searchMemory("alpha", root)).toHaveLength(3);
    expect(await recallMemory("zebra", 9, root)).toEqual([]);
  });

  it("does not list a decided proposal as pending", async () => {
    const approved = await proposeMemory("one", {}, root);
    const rejected = await proposeMemory("two", {}, root);
    await approveMemory(approved.id, root);
    await rejectMemory(rejected.id, root);
    expect(await listMemory("pending", root)).toBe("No pending memory.\n");
    await expect(rejectMemory(approved.id, root)).rejects.toThrow(/not found/);
    await expect(approveMemory(approved.id, root)).rejects.toThrow(/not found/);
  });
});

it("does not lose changes made at the same time", async () => {
  const file = path.join(root, "same.json");
  await Promise.all(Array.from({ length: 30 }, (_, index) => artifactStore.writeJson(file, { index })));
  expect(JSON.parse(await fs.readFile(file, "utf8"))).toHaveProperty("index");
  expect(await fs.readdir(root)).toEqual(["same.json"]);

  await loadFeatureList(root);
  await Promise.all(Array.from({ length: 8 }, (_, index) => addFeature(`feature ${index}`, [], root)));
  expect((await loadFeatureList(root)).features).toHaveLength(8);

  const { folder: spec } = await createSpec("parallel", root);
  await addSpecTask(spec, "extra", root);
  await Promise.all([1, 2, 3, 4, 5, 6].map((index) => markSpecTaskDone(spec, index, root)));
  expect((await listSpecTasks(spec, root)).match(/\[x\]/g)).toHaveLength(6);
  for (const index of [99, 0, Number("abc")]) await expect(markSpecTaskDone(spec, index, root)).rejects.toThrow(/not found/);

  const proposals = [];
  for (let index = 0; index < 5; index += 1) proposals.push(await proposeMemory(`proposal ${index}`, {}, root));
  await Promise.all(proposals.map((item) => rejectMemory(item.id, root)));
  expect(await listMemory("pending", root)).toBe("No pending memory.\n");
});

it("status tells an ordinary project about its own work, not about SotuRail", async () => {
  await git("init", "-q");
  await write(".gitignore", ".soturail/\n");
  await write("package.json", '{"name":"shop","version":"3.0.0"}\n');
  await write("check.cjs", "process.exitCode = require('node:fs').existsSync('broken') ? 1 : 0;\n");
  await git("add", ".");
  await git("commit", "-qm", "base");
  const agent = async () => fs.readFile((await buildStatus(root)).paths.agent, "utf8");
  expect(await agent()).toMatch(/checks: none recorded/);
  expect(await agent()).not.toMatch(/soturail (?:self|release|brain|eval|bench|native|dashboard)\b|readiness|Brain/);

  await executeRunCommand(["node", "check.cjs"], { summaryOnly: true }, root);
  expect(await agent()).toContain("`node check.cjs`: passed on the current files");
  await write("broken", "");
  expect(await agent()).toContain("ran before the last change");
  await executeRunCommand(["node", "check.cjs"], { summaryOnly: true }, root);
  expect(await agent()).toMatch(/node check\.cjs`: FAILED[\s\S]*1 recorded check\(s\) failed/);
});

it("deprecated commands say what to use, on stderr only", async () => {
  const { buildProgram } = await import("../src/cli.js");
  const program = buildProgram();
  expect(program.commands.filter((command) => command.description().endsWith("(deprecated)")).map((command) => command.name()).sort()).toEqual(["brain", "obs", "reverse", "tasklet"]);
  const errors = vi.spyOn(process.stderr, "write").mockReturnValue(true);
  const output = vi.spyOn(process.stdout, "write").mockReturnValue(true);
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(root);
  try {
    await program.parseAsync(["tasklet", "list"], { from: "user" });
    expect(errors.mock.calls.join("")).toMatch(/^Deprecated: soturail tasklet .*v2\.0/);
    expect(output.mock.calls.join("")).not.toContain("Deprecated");
  } finally {
    for (const spy of [errors, output, cwd]) spy.mockRestore();
  }
});

describe("project brain", () => {
  const claims = () => readJsonl<BrainClaimRecord>(getWorkspacePaths(root).brainClaimsFile);

  it("records only what is true of the project, once, with the right line", async () => {
    await write("package.json", '{\n  "private": true,\n  "description": "A shop",\n  "name": "shop",\n  "version": "1.0.0",\n  "scripts": { "test": "node --test" }\n}\n');
    const { profile } = await scanBrain(root);
    expect(profile).toMatchObject({ identity: "A shop", knownReleaseProcess: ["npm run test"] });
    expect((await claims()).map((claim) => [claim.claim, claim.status, claim.sourceRange.startLine])).toEqual([
      ["Package name is shop.", "verified", 4], ["Package version is 1.0.0.", "verified", 5]
    ]);
    expect((await scanBrain(root)).claimsAdded).toBe(0);
    await write("package.json", '{\n  "name": "shop",\n  "version": "2.0.0"\n}\n');
    await scanBrain(root);
    expect((await claims()).map((claim) => [claim.claim, claim.status])).toEqual([
      ["Package version is 1.0.0.", "stale"], ["Package name is shop.", "verified"], ["Package version is 2.0.0.", "verified"]
    ]);
    expect(await recallBrain("kubernetes", root)).toContain("matches_count: 0");
    expect((await reverseGaps(root)).gaps.some((gap) => gap.gap.includes("Project Brain docs"))).toBe(false);
  });
});

it("policy: a decision takes the item out of the queue and cannot be contradicted", async () => {
  const item = await queuePolicyItem("npm publish", "publish 1.0.0", "release", undefined, root);
  await decidePolicyItem(item.id, "rejected", root);
  expect(await listPolicyQueue(root)).toEqual([]);
  await expect(decidePolicyItem(item.id, "approved", root)).rejects.toThrow(/Already rejected/);
});

it("knowledge: only a change in a source makes a pack stale", async () => {
  await write("docs/guide.md", "---\ntitle: Guide\n---\n\n# Guide\n\nHow to deploy the shop.\n");
  const { dir } = await compileKnowledge("guide", ["docs"], root);
  expect(await fs.readFile(path.join(dir, "SKILL.md"), "utf8")).toContain("How to deploy the shop.");
  await write("src/other.ts", "export {};\n");
  expect((await verifyKnowledge("guide", root)).status).toBe("verified");
  await write("docs/guide.md", "# Guide\n\nChanged.\n");
  expect((await verifyKnowledge("guide", root)).changedSources).toEqual(["docs/guide.md"]);
});

describe("diagram validator", () => {
  it.each([
    "flowchart TB\n  A[Start] --> B{ok?}", "%% note\ngraph LR;\n  A-->B", "sequenceDiagram\n  A->>B: hi", "---\ntitle: x\n---\nerDiagram\n  A ||--o{ B : has",
    'flowchart LR\n  A["f(x) [y"] --> B', "flowchart LR\n  A>flag] --> B", 'flowchart LR\n  A["two\n lines"] --> B'
  ])("accepts %j", (text) => { expect(validateMermaidDiagram(text)).toMatchObject({ valid: true }); });

  it.each(["hello\nflowchart LR\n  A-->B", "flowchart LR\n  A[Start --> B", 'flowchart LR\n  A["open] --> B', "flowchart sideways\n  A-->B"])("rejects %j", (text) => {
    expect(validateMermaidDiagram(text)).toMatchObject({ valid: false });
  });
});
