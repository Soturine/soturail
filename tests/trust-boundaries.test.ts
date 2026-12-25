import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { formatFile } from "../src/commands/format.js";
import { executeRunCommand } from "../src/commands/run.js";
import { addMemory, proposeMemory } from "../src/commands/memory.js";
import { addSpecTask, createSpec, listSpecTasks, markSpecTaskDone, validateSpecs } from "../src/commands/spec.js";
import { exportAgents, installAgent } from "../src/core/agent-exporter.js";
import { contractIntegrity, contractRevisionPath } from "../src/core/contract-lifecycle.js";
import { contractFoundationDigest, createChangeContract } from "../src/core/change-contract.js";
import { appendJsonl, ensureWorkspace, getWorkspacePaths } from "../src/core/config.js";
import { offloadContext, restoreOffload, selectContext } from "../src/core/context-intelligence.js";
import { auditDiagram } from "../src/core/diagram-rail.js";
import { ingestDocument } from "../src/core/document-ingest.js";
import { collectEvidence, verifyEvidence } from "../src/core/evidence-provenance.js";
import { compareFormats } from "../src/core/format-compare.js";
import { gitChangedFiles } from "../src/core/git.js";
import { validateJsonFile } from "../src/core/json-validator.js";
import { captureMemoryFromFile } from "../src/core/memory-rail.js";
import { RawStore } from "../src/core/raw-store.js";
import { reverseScan } from "../src/core/reverse-specification.js";
import { createRunWorkspace, showRunWorkspace } from "../src/core/run-workspace.js";
import { createWorkflow, planWorkflow, readWorkflow } from "../src/core/workflow-store.js";
import { createWorkspaceFingerprint } from "../src/core/workspace-fingerprint.js";
import { assertArtifactId, WorkspaceGuard } from "../src/core/workspace-guard.js";

const exec = promisify(execFile);
const temporaryDirectories: string[] = [];
const CANARY = "CANARY-OUTSIDE-WORKSPACE";
const DENIED = /escapes allowed boundary|Probable secret|trusted policy|Git internals|Invalid .* id/;

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })));
});

describe("caller-supplied paths stay inside the project", () => {
  it("refuses reads of outside files, through traversal, absolute paths and junctions", async () => {
    const { root, outside } = await projectWithOutside();
    await fs.symlink(outside, path.join(root, "link"), process.platform === "win32" ? "junction" : "dir");
    const readers: Array<[string, (file: string) => Promise<unknown>]> = [
      ["context offload", (file) => offloadContext(file, root)],
      ["ingest", (file) => ingestDocument(file, "docs", root)],
      ["memory capture", (file) => captureMemoryFromFile(file, {}, root)],
      ["memory add --file", (file) => addMemory("note", { file }, root)],
      ["memory propose --file", (file) => proposeMemory("note", { file }, root)],
      ["format", (file) => formatFile(file, {}, root)],
      ["format compare", (file) => compareFormats(file, root)],
      ["validate json", (file) => validateJsonFile(file, {}, root)],
      ["diagram audit", (file) => auditDiagram(file, root)],
      ["reverse scan", (file) => reverseScan(file, root)]
    ];
    for (const [name, read] of readers) {
      for (const target of ["../outside/canary.md", path.join(outside, "canary.md"), "link/canary.md"]) {
        await expect(read(target), `${name} ${target}`).rejects.toThrow(DENIED);
      }
    }
  });

  it("refuses secret files, raw logs and Git internals, including nested repositories", async () => {
    const { root } = await projectWithOutside();
    await fs.mkdir(path.join(root, "vendor", ".git"), { recursive: true });
    await fs.writeFile(path.join(root, "vendor", ".git", "config"), CANARY);
    await fs.mkdir(path.join(root, ".soturail", "raw"), { recursive: true });
    await fs.writeFile(path.join(root, ".soturail", "raw", "run.log"), CANARY);
    for (const file of [".env", ".npmrc", ".netrc", "id_ecdsa", "release.keystore"]) await fs.writeFile(path.join(root, file), CANARY);
    for (const file of [".env", ".npmrc", ".netrc", "id_ecdsa", "release.keystore", "vendor/.git/config", ".soturail/raw/run.log"]) {
      await expect(offloadContext(file, root), file).rejects.toThrow(DENIED);
    }
    // Names that merely resemble protected ones stay readable.
    for (const file of ["secretary.md", ".gitattributes", "environment.ts", "keystore.ts"]) {
      await fs.writeFile(path.join(root, file), "ordinary");
      await expect(new WorkspaceGuard(root).assertAllowedRead(file), file).resolves.toContain(file);
    }
  });

  it("refuses secrets in reverse scans and linked files inside a spec folder", async () => {
    const { root, outside } = await projectWithOutside();
    await fs.writeFile(path.join(root, ".env"), "TOKEN=x\n");
    await expect(reverseScan(".env", root)).rejects.toThrow(DENIED);
    await fs.mkdir(path.join(root, "config"));
    await fs.writeFile(path.join(root, "config", "credentials.json"), JSON.stringify({ note: CANARY }));
    await fs.writeFile(path.join(root, "config", "app.json"), "{}");
    // Only app.json: the credentials file next to it is never opened.
    expect((await reverseScan("config", root)).report.filesScanned).toBe(1);

    await fs.mkdir(path.join(root, "specs", "x"), { recursive: true });
    const linked = await fs.symlink(path.join(outside, "tasks.md"), path.join(root, "specs", "x", "tasks.md"), "file").then(() => true, (error: NodeJS.ErrnoException) => {
      // Creating file links needs a privilege on Windows; the other platforms always cover this.
      if (process.platform === "win32" && error.code === "EPERM") return false;
      throw error;
    });
    if (!linked) return;
    await expect(addSpecTask("specs/x", "planted", root)).rejects.toThrow(DENIED);
    await expect(markSpecTaskDone("specs/x", 1, root)).rejects.toThrow(DENIED);
    await expect(listSpecTasks("specs/x", root)).rejects.toThrow(DENIED);
    expect(await fs.readFile(path.join(outside, "tasks.md"), "utf8")).toBe("- [ ] outside task\n");
  });

  it("refuses writes outside the project", async () => {
    const { root, outside } = await projectWithOutside();
    const before = await fs.readdir(outside);
    await expect(installAgent("generic", { output: "../outside/planted.md", yes: true }, root)).rejects.toThrow(DENIED);
    await expect(exportAgents("generic", { out: "../outside" }, root)).rejects.toThrow(DENIED);
    await expect(addSpecTask("../outside", "x", root)).rejects.toThrow(DENIED);
    await expect(markSpecTaskDone("../outside", 1, root)).rejects.toThrow(DENIED);
    await expect(planWorkflow("../../../outside", root)).rejects.toThrow(DENIED);
    expect(await fs.readdir(outside)).toEqual(before);
    expect(await fs.readFile(path.join(outside, "workflow.yml"), "utf8")).toContain("state: draft");
  });

  it("refuses identifiers that are paths, devices or alternate data streams", async () => {
    const { root } = await projectWithOutside();
    for (const id of ["../../../outside", "..\\..\\outside", "..", ".", "", "a/b", "C:x", "id:stream", "NUL", "com1.txt", "trailing.", "trailing ", "nul\0byte"]) {
      expect(() => assertArtifactId(id), JSON.stringify(id)).toThrow(/Invalid artifact id/);
      await expect(restoreOffload(id, root)).rejects.toThrow(DENIED);
      await expect(showRunWorkspace(id, root)).rejects.toThrow(DENIED);
      await expect(readWorkflow(id, root)).rejects.toThrow(DENIED);
      expect(() => contractRevisionPath(id, 2)).toThrow(DENIED);
    }
    for (const id of ["offload_20261224_ab12", "20261224-correção", "契約-1", "v1.7.0", "console", "auxiliary"]) expect(assertArtifactId(id)).toBe(id);
  });

  it("keeps legitimate use working", async () => {
    const { root } = await projectWithOutside();
    await fs.writeFile(path.join(root, "guia de ação.md"), "# Guia\n\nUse `npm test`.\n");
    const byPath = await offloadContext("guia de ação.md", root);
    expect(byPath.source).toBe("guia de ação.md");
    await expect(restoreOffload(byPath.id, root)).resolves.toContain("npm test");
    expect((await offloadContext(path.join(root, "guia de ação.md"), root)).source).toBe("guia de ação.md");

    const raw = new RawStore(root);
    const log = await raw.createLog("npm test");
    await new Promise<void>((resolve) => log.stream.end("recorded output", resolve));
    await raw.appendRunRecord({ raw_id: log.rawId, path: log.relativePath, command: "npm test", exit_code: 0, created_at: log.createdAt, compressor: "none", raw_tokens_estimated: 1, compressed_tokens_estimated: 1 });
    const byRawId = await offloadContext(log.rawId, root);
    expect(byRawId.source).toBe(`raw_id:${log.rawId}`);
    await expect(restoreOffload(byRawId.id, root)).resolves.toBe("recorded output");
    await expect(offloadContext("no-such-thing", root)).rejects.toThrow(/Could not find local file or raw_id/);

    expect((await ingestDocument("guia de ação.md", "docs", root)).source_file).toBe("guia de ação.md");
    expect((await addMemory("future file", { file: "not/yet.ts" }, root)).scope).toBe("not/yet.ts");
    const spec = await createSpec("Pagamento", root);
    await addSpecTask(spec.folder, "nova tarefa", root);
    await expect(listSpecTasks(spec.folder, root)).resolves.toContain("nova tarefa");
    await expect(validateSpecs(spec.folder, root)).resolves.toContain("OK acceptance criteria");
    const run = await createRunWorkspace("Demo", {}, root);
    await expect(showRunWorkspace(run.record.runId, root)).resolves.toContain("title: Demo");
    const workflow = await createWorkflow("Correção de login", root);
    await expect(planWorkflow(workflow.id, root)).resolves.toMatchObject({ state: "planned" });
    await expect(exportAgents("generic", { out: "exported" }, root)).resolves.toMatchObject({ written: expect.arrayContaining([expect.stringContaining("exported")]) });
  });
});

describe("workspace fingerprint fails closed", () => {
  it("never reports a workspace as unchanged when Git status cannot be read", async () => {
    const root = await gitProject();
    await fs.writeFile(path.join(root, ".git", "index"), "garbage");
    const before = await createWorkspaceFingerprint(root);
    await fs.writeFile(path.join(root, "a.ts"), "edited\n");
    const after = await createWorkspaceFingerprint(root);
    expect(before.freshnessBasis).toBe("unavailable");
    expect(after.dirty).toBe(true);
    expect(after.fingerprint).not.toBe(before.fingerprint);
    expect(await gitChangedFiles(root)).toBeNull();
  });

  it("sees repeated edits, sibling edits and only sibling-relevant state in a monorepo package", async () => {
    const root = await gitProject("packages/app");
    await fs.writeFile(path.join(root, "a.ts"), "2\n");
    const first = await createWorkspaceFingerprint(root);
    expect((await createWorkspaceFingerprint(root)).fingerprint).toBe(first.fingerprint);
    await ensureWorkspace(root);
    await fs.mkdir(path.join(root, ".soturail", "raw"), { recursive: true });
    const initialized = await createWorkspaceFingerprint(root);
    await fs.writeFile(path.join(root, ".soturail", "raw", "x.log"), "own runtime state");
    expect((await createWorkspaceFingerprint(root)).fingerprint).toBe(initialized.fingerprint);
    await fs.writeFile(path.join(root, "a.ts"), "3\n");
    const second = await createWorkspaceFingerprint(root);
    expect(second.fingerprint).not.toBe(initialized.fingerprint);
    await fs.writeFile(path.join(root, "..", "shared.ts"), "sibling\n");
    expect((await createWorkspaceFingerprint(root)).fingerprint).not.toBe(second.fingerprint);
    expect((await gitChangedFiles(root))?.map((file) => file.path)).toEqual(expect.arrayContaining(["a.ts", "../shared.ts"]));
  });

  it("sees edits to large files and inside nested repositories", async () => {
    const root = await gitProject();
    const large = Buffer.alloc(11 * 1024 * 1024, 1);
    await fs.writeFile(path.join(root, "large.bin"), large);
    const first = await createWorkspaceFingerprint(root);
    large[5] = 9;
    await fs.writeFile(path.join(root, "large.bin"), large);
    const second = await createWorkspaceFingerprint(root);
    expect(second.fingerprint).not.toBe(first.fingerprint);

    await fs.mkdir(path.join(root, "nested"));
    await exec("git", ["init", "-q"], { cwd: path.join(root, "nested"), windowsHide: true });
    await fs.writeFile(path.join(root, "nested", "n.ts"), "1\n");
    const third = await createWorkspaceFingerprint(root);
    await fs.writeFile(path.join(root, "nested", "n.ts"), "2\n");
    expect((await createWorkspaceFingerprint(root)).fingerprint).not.toBe(third.fingerprint);
  });
});

describe("evidence is bound to the workspace a check ran against", () => {
  it("does not call evidence verified when the code changed after the check passed", async () => {
    const root = await gitProject();
    await recordRun(root, "npm test", 0);
    expect((await collectEvidence(root)).evidence).toMatchObject({ status: "verified", checks: [{ status: "verified" }] });

    await fs.writeFile(path.join(root, "a.ts"), "broken\n");
    const { evidence } = await collectEvidence(root);
    expect(evidence).toMatchObject({ status: "unverified", checks: [{ status: "stale" }] });
    expect(evidence.warnings.join("\n")).toContain("did not run against the current workspace");
    expect((await verifyEvidence(root)).evidence.status).not.toBe("verified");
  });

  it("uses the latest run of each check and never trusts an unbound record", async () => {
    const root = await gitProject();
    await recordRun(root, "npm test", 1);
    expect((await collectEvidence(root)).evidence.status).toBe("blocked");
    await recordRun(root, "npm  test", 0);
    expect((await collectEvidence(root)).evidence).toMatchObject({ status: "verified", blockers: [] });
    await recordRun(root, "npm run lint", 1);
    expect((await collectEvidence(root)).evidence.status).toBe("blocked");

    const legacy = await gitProject();
    await recordRun(legacy, "npm test", 0, false);
    expect((await collectEvidence(legacy)).evidence).toMatchObject({ status: "unverified", checks: [{ status: "unverified" }] });
  });

  it("does not invent missing sources for deletions, renames and non-ASCII names", async () => {
    const root = await gitProject();
    await fs.rm(path.join(root, "b.ts"));
    await fs.writeFile(path.join(root, "ação.ts"), "2\n");
    await exec("git", ["mv", "a.ts", "renomeado.ts"], { cwd: root, windowsHide: true });
    await recordRun(root, "npm test", 0);
    const { evidence } = await collectEvidence(root);
    expect(evidence.filesChanged.map((file) => file.path).sort()).toEqual(["ação.ts", "b.ts", "renomeado.ts"].sort());
    expect((await verifyEvidence(root)).evidence).toMatchObject({ status: "verified", blockers: [] });
    // A source that disappears after collection is still reported.
    await fs.rm(path.join(root, "renomeado.ts"));
    expect((await verifyEvidence(root)).evidence.blockers).toContain("Missing source: renomeado.ts");
  });
});

describe("contract scope", () => {
  it("reports sibling-package changes as out of scope from a monorepo package", async () => {
    const root = await gitProject("packages/app");
    const contract = await createChangeContract(contractInput(["src"]), root);
    await fs.mkdir(path.join(root, "src"));
    await fs.writeFile(path.join(root, "src", "ok.ts"), "1\n");
    expect(await contractIntegrity(contract, root)).toMatchObject({ state: "intact", changedFiles: ["src/ok.ts"] });
    await fs.writeFile(path.join(root, "..", "shared.ts"), "1\n");
    const integrity = await contractIntegrity(contract, root);
    expect(integrity.state).toBe("revision-required");
    expect(integrity.reasons.map((item) => item.code)).toContain("contract_scope_exceeded");
  });

  it("never passes a contract-supplied option to Git", async () => {
    const root = await gitProject();
    const contract = await createChangeContract(contractInput(["src"]), root);
    await expect(contractIntegrity({ ...contract, baselineHead: "--output=planted.txt" }, root)).rejects.toThrow(/not a commit id/);
    await expect(fs.access(path.join(root, "planted.txt"))).rejects.toThrow();
  });
});

describe("evidence binds to one unchanged state", () => {
  const edit = (code: number) => `"${process.execPath}" -e "require('fs').writeFileSync('a.ts', '// edited'); process.exit(${code}) // npm test"`;
  const execute = (command: string, root: string) => executeRunCommand([command], {}, root);

  it("does not accept a pass whose workspace changed while it ran, and accepts the stable rerun", async () => {
    const root = await gitProject();
    const first = await execute(edit(0), root);
    expect(first.record.workspace_changed_during_run).toBe(true);
    expect(first.summary).toContain("not evidence for the current state");
    expect((await collectEvidence(root)).evidence.status).toBe("unverified");

    const second = await execute(edit(0), root);
    expect(second.record.workspace_changed_during_run).toBeUndefined();
    expect((await collectEvidence(root)).evidence.status).toBe("verified");
  });

  it("keeps a failure blocking even when the workspace changed while it ran", async () => {
    const root = await gitProject();
    await execute(edit(1), root);
    expect((await collectEvidence(root)).evidence.status).toBe("blocked");
  });

  it("does not let another check outvote a failure that was never repeated", async () => {
    const root = await gitProject();
    await recordRun(root, "npm test", 1);
    await fs.writeFile(path.join(root, "a.ts"), "// edited\n");
    await recordRun(root, "npm run lint", 0);
    expect((await collectEvidence(root)).evidence).toMatchObject({ status: "blocked", blockers: ["npm test exited 1"] });
    expect((await verifyEvidence(root)).evidence.status).toBe("blocked");
    await recordRun(root, "npm test", 0);
    expect((await collectEvidence(root)).evidence.status).toBe("verified");
  });

  it("identifies a changed link by its target name instead of scanning the target", async () => {
    const { root, outside } = await projectWithOutside();
    await exec("git", ["init", "-q"], { cwd: root, windowsHide: true });
    for (let index = 0; index < 5; index += 1) await fs.writeFile(path.join(outside, `${index}.txt`), "x");
    await fs.symlink(outside, path.join(root, "data"), process.platform === "win32" ? "junction" : "dir");
    const first = await createWorkspaceFingerprint(root, { maxScanFiles: 2 });
    expect(first.freshnessBasis).toBe("git");
    expect((await createWorkspaceFingerprint(root, { maxScanFiles: 2 })).fingerprint).toBe(first.fingerprint);
  });

  it("ignores the SotuRail state of other packages in a monorepo", async () => {
    const root = await gitProject("packages/app");
    const contract = await createChangeContract(contractInput(["a.ts"]), root);
    const before = (await createWorkspaceFingerprint(root)).fingerprint;
    await fs.mkdir(path.join(root, "..", "other", ".soturail", "metrics"), { recursive: true });
    await fs.writeFile(path.join(root, "..", "other", ".soturail", "metrics", "metrics.jsonl"), "{}\n");
    expect((await createWorkspaceFingerprint(root)).fingerprint).toBe(before);
    expect((await contractIntegrity(contract, root)).state).toBe("intact");
  });

  it("does not report movement in a project without Git", async () => {
    const { root } = await projectWithOutside();
    expect((await execute(`"${process.execPath}" -e "0"`, root)).record.workspace_changed_during_run).toBeUndefined();
  });

  it("detects a moved contract baseline and still accepts digests from before it was covered", async () => {
    const root = await gitProject();
    const contract = await createChangeContract(contractInput(["src"]), root);
    const other = (await exec("git", ["commit-tree", "HEAD^{tree}", "-m", "other"], { cwd: root, windowsHide: true })).stdout.trim();
    expect((await contractIntegrity({ ...contract, baselineHead: other }, root)).reasons.map((item) => item.code)).toContain("contract_modified");

    const { baselineHead, ...unbound } = contract;
    const legacy = { ...contract, foundationDigest: contractFoundationDigest(unbound) };
    expect(baselineHead).toBeTruthy();
    expect((await contractIntegrity(legacy, root)).state).toBe("intact");
    expect((await contractIntegrity({ ...legacy, intent: "edited" }, root)).state).toBe("revision-required");
  });
});

describe("run arguments", () => {
  it("reach the program as they were given, whatever the shell would make of them", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-argv-"));
    try {
      const args = ["a&echo SPLIT", "a&hostname", "a|b", "f(x)", "a;b", "a>b", "$HOME", "x $HOME", "`id`", "it's", '{"a":1}', '{"a&b":"c|d"}', 'say "a & b" (c)', "C:\\dir\\", "C:\\my dir\\", 'end\\"', "a^b", "", "ação", "--x=1 2"];
      const { summary } = await executeRunCommand(["node", "-p", "JSON.stringify(process.argv.slice(1))", "--", ...args], { summaryOnly: true }, root);
      expect(JSON.parse(summary.split("\n").find((line) => line.startsWith("["))!)).toEqual(args);
      const chained = await executeRunCommand(["node", "-p", "1+1", "&&", "node", "-p", "2+3"], { summaryOnly: true }, root);
      expect(chained.summary).toMatch(/^2\r?\n5\r?$/m);
    } finally {
      await fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  });
});

describe("guard errors", () => {
  it("name the path the caller wrote, not where it resolves", async () => {
    const { root, outside } = await projectWithOutside();
    await fs.symlink(outside, path.join(root, "link"), process.platform === "win32" ? "junction" : "dir");
    const guard = new WorkspaceGuard(root);
    for (const input of ["link/canary.md", "../outside/canary.md", "docs/missing.md"]) {
      const message = await guard.assertAllowedRead(input).then(() => "", (error: Error) => error.message);
      expect(message).toContain(input);
      expect(message).not.toContain(path.dirname(root));
      expect(message).not.toContain(path.basename(path.dirname(root)));
    }
  });
});

describe("context routing provenance", () => {
  it("attributes expert and role separately when only one was declared", async () => {
    const root = await gitProject();
    expect((await selectContext("fix the login bug", 5, root, { expert: "security" })).routing).toMatchObject({ authority: "mixed", expert: "agent-declared", role: "heuristic-fallback" });
    expect((await selectContext("fix the login bug", 5, root, { role: "reviewer" })).routing).toMatchObject({ authority: "mixed", expert: "heuristic-fallback", role: "agent-declared" });
    expect((await selectContext("fix the login bug", 5, root, { expert: "code", role: "reviewer" })).routing).toMatchObject({ authority: "agent-declared", expert: "agent-declared", role: "agent-declared" });
    expect((await selectContext("fix the login bug", 5, root)).routing).toMatchObject({ authority: "heuristic-fallback", expert: "heuristic-fallback", role: "heuristic-fallback" });
  });
});

function contractInput(scope: string[]) {
  return { id: "scope", title: "t", intent: "i", risk: "low" as const, decisions: [], acceptanceCriteria: ["works"], requiredChecks: [], evidencePolicy: { runtimeEvidenceRequired: false, independentReviewRequired: false, humanApprovalRequired: false }, scope };
}

async function recordRun(root: string, command: string, exitCode: number, bound = true): Promise<void> {
  await ensureWorkspace(root);
  const workspace = await createWorkspaceFingerprint(root);
  await appendJsonl(getWorkspacePaths(root).rawIndex, { raw_id: "aaaaaaaa", path: "x", command, exit_code: exitCode, created_at: new Date().toISOString(), compressor: "none", raw_tokens_estimated: 1, compressed_tokens_estimated: 1, ...(bound ? { workspace_fingerprint: workspace.fingerprint } : {}) });
}

async function projectWithOutside(): Promise<{ root: string; outside: string }> {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-boundary-"));
  temporaryDirectories.push(base);
  const root = path.join(base, "project");
  const outside = path.join(base, "outside");
  await fs.mkdir(root);
  await fs.mkdir(outside);
  await fs.writeFile(path.join(outside, "canary.md"), `# ${CANARY}\n`);
  await fs.writeFile(path.join(outside, "tasks.md"), "- [ ] outside task\n");
  await fs.writeFile(path.join(outside, "workspace.json"), JSON.stringify({ runId: "x", title: CANARY, skills: [], rawIds: [], offloadIds: [], policyDecisions: [] }));
  await fs.writeFile(path.join(outside, "workflow.yml"), `id: x\ntitle: "${CANARY}"\nstate: draft\ncreated_at: a\nupdated_at: b\n`);
  return { root, outside };
}

async function gitProject(subdirectory = ""): Promise<string> {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-trust-"));
  temporaryDirectories.push(base);
  const root = path.join(base, subdirectory);
  await fs.mkdir(root, { recursive: true });
  for (const file of ["a.ts", "b.ts", "ação.ts"]) await fs.writeFile(path.join(root, file), `// ${file}\n`);
  for (const args of [["init", "-q"], ["config", "user.email", "test@example.com"], ["config", "user.name", "SotuRail Test"], ["add", "."], ["commit", "-qm", "fixture"]]) {
    await exec("git", args, { cwd: base, windowsHide: true });
  }
  return root;
}
