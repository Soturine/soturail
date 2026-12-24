import { PassThrough } from "node:stream";
import { promises as fs } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildCachePayload, readCacheBlocks } from "../src/core/cache-normalizer.js";
import { appendJsonl, ensureWorkspace, getWorkspacePaths, defaultConfig } from "../src/core/config.js";
import { isAlwaysIgnored, normalizeForIgnore, scanRepository } from "../src/core/file-scanner.js";
import { MetricsStore } from "../src/core/metrics-store.js";
import { RawStore } from "../src/core/raw-store.js";
import { isDangerousCommand, UNSAFE_CONFIRMATION, validateCommand } from "../src/core/safety-policy.js";
import { reduceAgentResponse } from "../src/compressors/agent-response-reducer.js";
import { compressOutput } from "../src/compressors/index.js";
import { compactJsonToonWithMetrics } from "../src/compressors/json-toon.js";
import { compareEngines, runBenchmarks } from "../src/commands/bench.js";
import { expandRawLog, redactProbableSecrets } from "../src/commands/expand.js";
import { ingestCommand } from "../src/commands/ingest.js";
import { formatInitReport, runInit } from "../src/commands/init.js";
import { formatProgressiveRead } from "../src/commands/read.js";
import { executeRunCommand } from "../src/commands/run.js";
import { checkRules, listRules } from "../src/commands/rules.js";
import { collectStats, formatStats } from "../src/commands/stats.js";
import { applyBlockDedupe } from "../src/core/block-dedupe.js";
import { DedupeStore } from "../src/core/dedupe-store.js";
import { drainedPassThrough, tempRoot, writeFile } from "./helpers/workspace.js";

describe("soturail init", () => {
  it("is idempotent and does not overwrite user-edited files", async () => {
    const root = await tempRoot();
    const first = await runInit(root);
    expect(first.created).toContain(path.normalize(".soturail/config/config.json"));
    expect(await fs.readFile(path.join(root, ".soturail", "raw", "index.jsonl"), "utf8")).toBe("");

    await writeFile(path.join(root, "AGENTS.md"), "custom agent instructions\n");
    const second = await runInit(root, { withDocs: true });

    expect(await fs.readFile(path.join(root, "AGENTS.md"), "utf8")).toBe("custom agent instructions\n");
    expect(second.skipped).toContain("AGENTS.md");
  });

  it("creates nothing outside .soturail/ by default", async () => {
    const root = await tempRoot();
    const before = new Set(await fs.readdir(root));
    const report = await runInit(root);
    const added = (await fs.readdir(root)).filter((entry) => !before.has(entry));
    expect(added).toEqual([".soturail"]);
    expect(report.created.every((item) => item.startsWith(".soturail"))).toBe(true);
    expect(report.created).toContain(path.normalize(".soturail/.gitignore"));
    expect(formatInitReport(report)).toMatch(/--with-docs/);
  });

  it("scaffolds starter docs and examples with --with-docs", async () => {
    const root = await tempRoot();
    const report = await runInit(root, { withDocs: true });
    const expected = [
      path.join("docs", "agents.md"),
      path.join("docs", "mcp.md"),
      path.join("docs", "skill-rail.md"),
      path.join("docs", "context-packs.md"),
      path.join("docs", "comparisons.md"),
      path.join("docs", "workflow-rail.md"),
      path.join("docs", "first-real-workflow.md"),
      path.join("examples", "README.md"),
      path.join("examples", "agents", "README.md"),
      path.join("examples", "agents", "claude.md"),
      path.join("examples", "agents", "codex.md"),
      path.join("examples", "agents", "gemini.md"),
      path.join("examples", "agents", "cursor.md"),
      path.join("examples", "agents", "antigravity.md"),
      path.join("examples", "workflows", "README.md"),
      path.join("examples", "workflows", "bugfix-workflow.md"),
      path.join("examples", "workflows", "release-workflow.md"),
      path.join("examples", "skills", "README.md"),
      path.join("examples", "skills", "code-review-skill.yml"),
      path.join("examples", "skills", "release-manager-skill.yml"),
      path.join("examples", "skills", "bug-triage-skill.yml"),
      path.join("examples", "skills", "java-student-helper-skill.yml"),
      path.join("examples", "skills", "php-web-reviewer-skill.yml"),
      path.join("examples", "mcp", "initialize.json"),
      path.join("examples", "mcp", "resources-list.json"),
      path.join("examples", "mcp", "resources-read-repo-map.json"),
      path.join("examples", "mcp", "tools-list.json"),
      path.join("examples", "context-packs", "generic-workflow.md"),
      path.join("examples", "hooks", "prompt-only-codex.md")
    ];

    for (const relative of expected) {
      await expect(fs.access(path.join(root, relative))).resolves.toBeUndefined();
      expect(report.created).toContain(path.normalize(relative));
    }
  });

  it("keeps generated docs free of stale fixed-version wording", async () => {
    const root = await tempRoot();
    await runInit(root, { withDocs: true });
    const files = [
      path.join(root, "docs", "architecture.md"),
      path.join(root, "docs", "mvp.md"),
      path.join(root, "docs", "prompt-caching.md"),
      path.join(root, "docs", "workflow-rail.md")
    ];
    const generated = (await Promise.all(files.map((file) => fs.readFile(file, "utf8")))).join("\n");

    expect(generated).not.toContain("v0.1.0");
    expect(generated).not.toContain("v0.3.0");
    expect(generated).toContain("SotuRail is local-first TypeScript/Node.js software.");
    expect(generated).toContain("SotuRail reports estimated cache stability only unless provider metadata is imported.");
  });
});

describe("file scanner", () => {
  it("honors deny rules, best-effort gitignore and normalized paths", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, ".gitignore"), "ignored.txt\nignored-dir/\n*.tmp\n");
    await writeFile(path.join(root, "src", "app.ts"), "export function run() { return 1; }\n");
    await writeFile(path.join(root, "ignored.txt"), "ignored\n");
    await writeFile(path.join(root, "ignored-dir", "inside.ts"), "export const hidden = true;\n");
    await writeFile(path.join(root, "node_modules", "pkg.js"), "module.exports = 1;\n");
    await writeFile(path.join(root, ".soturail", "raw", "x.log"), "raw\n");
    await writeFile(path.join(root, "dist", "bundle.js"), "bundle\n");
    await writeFile(path.join(root, "image.png"), "not really an image\n");
    await writeFile(path.join(root, "large.txt"), "x".repeat(2048));

    const repoMap = await scanRepository(root, { ...defaultConfig, max_file_size_kb: 1 });
    const paths = repoMap.files.map((file) => file.path);

    expect(paths).toContain("src/app.ts");
    expect(paths).not.toContain("ignored.txt");
    expect(paths).not.toContain("ignored-dir/inside.ts");
    expect(paths).not.toContain("node_modules/pkg.js");
    expect(paths).not.toContain(".soturail/raw/x.log");
    expect(paths).not.toContain("dist/bundle.js");
    expect(paths).not.toContain("image.png");
    expect(paths).not.toContain("large.txt");
    expect(normalizeForIgnore("src\\nested\\file.ts")).toBe("src/nested/file.ts");
    expect(isAlwaysIgnored(".soturail\\raw\\x.log", false)).toBe(true);
    const app = repoMap.files.find((file) => file.path === "src/app.ts");
    expect(app?.symbols[0]?.name).toBe("run");
  });
});

describe("progressive reader", () => {
  it("prints small files fully with line prefixes", () => {
    const output = formatProgressiveRead("small.txt", "alpha\nbeta");
    expect(output).toContain("[Line 1]: alpha");
    expect(output).toContain("[Line 2]: beta");
    expect(output).not.toContain("Collapsed lines");
  });

  it("selects first lines, query blocks, last lines and full escape hatch for large files", () => {
    const lines = Array.from({ length: 200 }, (_, index) =>
      index === 99 ? "line 100 has critical goal marker" : `line ${index + 1}`
    );
    const output = formatProgressiveRead("large.txt", lines.join("\n"), { query: "critical goal" });

    expect(output).toContain("[Line 1]: line 1");
    expect(output).toContain("[Line 100]: line 100 has critical goal marker");
    expect(output).toContain("[Line 200]: line 200");
    expect(output).toContain("Collapsed lines");
    expect(output).toContain("soturail read large.txt --full");
    expect(output).not.toContain("[Line 50]: line 50");
  });
});

describe("safe runner and raw store", () => {
  it("tees command output into raw logs and manifest records", async () => {
    const root = await tempRoot();
    const stdout = drainedPassThrough();
    const stderr = drainedPassThrough();
    const command = `"${process.execPath}" -e "console.log('hello from runner')"`;
    const result = await executeRunCommand([command], { terminalStdout: stdout, terminalStderr: stderr }, root);
    const paths = getWorkspacePaths(root);
    const manifest = await fs.readFile(paths.rawIndex, "utf8");
    const records = manifest.trim().split(/\r?\n/).map((line) => JSON.parse(line) as { raw_id: string; path: string });
    const log = await fs.readFile(path.resolve(root, records[0]?.path ?? ""), "utf8");

    expect(result.exitCode).toBe(0);
    expect(records).toHaveLength(1);
    expect(records[0]?.raw_id).toBe(result.rawId);
    expect(log).toContain("hello from runner");
    expect(result.summary).toContain(`soturail expand ${result.rawId}`);
  });

  it("summary-only mode never sends an agent more than the output plus one trailer line", async () => {
    const root = await tempRoot();
    const mirrored: string[] = [];
    const stdout = new PassThrough();
    stdout.on("data", (chunk: Buffer) => mirrored.push(chunk.toString()));
    const small = `"${process.execPath}" -e "console.log('tiny ok')"`;
    const tiny = await executeRunCommand([small], { terminalStdout: stdout, terminalStderr: drainedPassThrough(), summaryOnly: true }, root);
    expect(mirrored.join("")).toBe("");
    expect(tiny.summary.match(/tiny ok/g)).toHaveLength(1);
    expect(tiny.summary.trimEnd().split(/\r?\n/).at(-1)).toBe(`[soturail] exit 0 · raw_id ${tiny.rawId} · full output: soturail expand ${tiny.rawId}`);
    expect(tiny.summary.length).toBeLessThan("tiny ok\n".length + 120);

    const noisy = `"${process.execPath}" -e "for (let i = 0; i < 400; i++) console.log('ok ' + i + ' passing step with repeated progress text')"`;
    const large = await executeRunCommand([noisy], { terminalStdout: stdout, terminalStderr: drainedPassThrough(), summaryOnly: true }, root);
    const rawLength = 400 * "ok 100 passing step with repeated progress text\n".length;
    expect(mirrored.join("")).toBe("");
    expect(large.summary.length).toBeLessThan(rawLength);
    expect(large.summary).toContain(`soturail expand ${large.rawId}`);
  });

  it("summary-only mode redacts probable secrets it prints", async () => {
    const root = await tempRoot();
    const leak = `"${process.execPath}" -e "console.log('token=ghp_abcdefghijklmnopqrstuvwxyz0123456789')"`;
    const result = await executeRunCommand([leak], { terminalStdout: drainedPassThrough(), terminalStderr: drainedPassThrough(), summaryOnly: true }, root);
    expect(result.summary).not.toContain("ghp_abcdefghijklmnopqrstuvwxyz0123456789");
  });
});

describe("expand", () => {
  it("retrieves byte-equivalent raw logs from raw_id", async () => {
    const root = await tempRoot();
    await ensureWorkspace(root);
    const rawStore = new RawStore(root);
    const log = await rawStore.createLog("echo raw");
    const raw = Buffer.from("alpha\nbeta\n");
    await new Promise<void>((resolve) => log.stream.end(raw, resolve));
    await rawStore.appendRunRecord({
      raw_id: log.rawId,
      path: log.relativePath,
      command: "echo raw",
      exit_code: 0,
      created_at: log.createdAt,
      compressor: "generic-stream",
      raw_tokens_estimated: 3,
      compressed_tokens_estimated: 2
    });

    const expanded = await expandRawLog(log.rawId, root);
    const metrics = await new MetricsStore(root).readAll();

    expect(Buffer.compare(expanded, raw)).toBe(0);
    expect(metrics.some((event) => event.type === "expand" && event.raw_id === log.rawId)).toBe(true);
  });

  it("redacts probable secrets by default for CLI-facing expansion", () => {
    const redacted = redactProbableSecrets([
      "Authorization: Bearer abcdefghijklmnopqrstuvwxyz123456",
      "OPENAI_API_KEY=sk-proj-abcdefghijklmnopqrstuvwxyz123456",
      "GITHUB_TOKEN=ghp_abcdefghijklmnopqrstuvwxyz123456"
    ].join("\n"));

    expect(redacted).toContain("Bearer [SOTURAIL_REDACTED]");
    expect(redacted).toContain("OPENAI_API_KEY=[SOTURAIL_REDACTED]");
    expect(redacted).not.toContain("abcdefghijklmnopqrstuvwxyz123456");
  });
});

describe("safety policy", () => {
  it("blocks dangerous commands and requires exact confirmation", () => {
    expect(isDangerousCommand("rm -rf dist")).toBe(true);
    expect(isDangerousCommand("git push origin main")).toBe(true);
    expect(validateCommand("npm test").ok).toBe(true);
    expect(validateCommand("sudo npm install").ok).toBe(false);
    expect(validateCommand("git push", "yes").ok).toBe(false);

    const bypassed = validateCommand("git push", UNSAFE_CONFIRMATION);
    expect(bypassed.ok).toBe(true);
    expect(bypassed.bypassed).toBe(true);
  });
});

describe("cache normalizer", () => {
  it("orders stable blocks before the dynamic footer", async () => {
    const root = await tempRoot();
    await ensureWorkspace(root);
    const paths = getWorkspacePaths(root);
    await writeFile(path.join(root, "AGENTS.md"), "Stable governance\n");
    await writeFile(path.join(paths.indexesDir, "repo-map.json"), JSON.stringify({ title: "Heuristic Repo Map", files: [] }));
    await writeFile(path.join(paths.specsDir, "main", "spec.md"), "# Main Spec\n\nStatus: Approved\n");
    await appendJsonl(paths.memoryFile, { content: "[approved] stable decision", approved: true });

    const result = await buildCachePayload(root, "dynamic footer contains raw_id=abc");
    const labels = result.sections.map((section) => section.label);
    const dynamicIndex = labels.indexOf("dynamic-footer");
    const blocks = await readCacheBlocks(root);

    expect(labels).toEqual(["static_header", "governance", "config", "repo_map", "approved_specs", "approved_memory", "dynamic-footer"]);
    expect(dynamicIndex).toBe(result.sections.length - 1);
    expect(blocks.map((block) => block.stable_order)).toEqual([...blocks.map((block) => block.stable_order)].sort((a, b) => a - b));
    expect(result.payload.indexOf("raw_id=abc")).toBeGreaterThan(result.payload.indexOf("Stable governance"));
  });

  it("keeps identical static prefix when only the dynamic footer changes", async () => {
    const root = await tempRoot();
    await ensureWorkspace(root);
    await writeFile(path.join(root, "AGENTS.md"), "Stable governance\n");
    const first = await buildCachePayload(root, "dynamic footer raw_id=one");
    const second = await buildCachePayload(root, "dynamic footer raw_id=two");
    const marker = "<!-- soturail:dynamic:dynamic-footer -->";

    expect(first.payload.split(marker)[0]).toBe(second.payload.split(marker)[0]);
  });
});

describe("dedupe", () => {
  it("summarizes repeated identical output while preserving both raw logs", async () => {
    const root = await tempRoot();
    const stdout = drainedPassThrough();
    const stderr = drainedPassThrough();
    const command = `"${process.execPath}" -e "console.log('same output')"`;
    const first = await executeRunCommand([command], { terminalStdout: stdout, terminalStderr: stderr }, root);
    const second = await executeRunCommand([command], { terminalStdout: stdout, terminalStderr: stderr }, root);
    const records = await new RawStore(root).readManifest();

    expect(second.summary).toContain(`Output identical to previous raw_id ${first.rawId}`);
    expect(records).toHaveLength(2);
  });

  it("reuses safe blocks without removing error blocks", async () => {
    const root = await tempRoot();
    await ensureWorkspace(root);
    const store = new DedupeStore(root);
    const safeBlock = Array.from({ length: 8 }, (_, index) => `cache hit package-${index}`).join("\n");
    const errorBlock = [
      "ERROR failed test",
      "AssertionError: expected 1 to be 2",
      "    at tests/app.test.ts:8:12",
      "security warning",
      "line 5",
      "line 6",
      "line 7",
      "line 8"
    ].join("\n");
    const first = await applyBlockDedupe(safeBlock, store, {
      rawId: "raw-one",
      blockMinLines: 8,
      recentWindow: 10,
      preserveErrorBlocks: true,
      similarMode: "off"
    });
    for (const block of first.newBlocks) {
      await store.appendBlocks([{ kind: "block", ...block }]);
    }

    const second = await applyBlockDedupe(`${safeBlock}\n${errorBlock}`, store, {
      rawId: "raw-two",
      blockMinLines: 8,
      recentWindow: 10,
      preserveErrorBlocks: true,
      similarMode: "off"
    });

    expect(second.output).toContain("[deduped block:");
    expect(second.output).toContain("AssertionError");
    expect(second.output).toContain("tests/app.test.ts:8:12");
    expect(second.reusedBlocks).toHaveLength(1);
  });
});

describe("branding assets", () => {
  it("keeps SVG logos vector-only and transparent for the main fox logo", async () => {
    const root = process.cwd();
    const fox = await fs.readFile(path.join(root, "docs", "assets", "soturail-fox.svg"), "utf8");
    const icon = await fs.readFile(path.join(root, "docs", "assets", "soturail-icon.svg"), "utf8");

    expect(fox).toContain("<title");
    expect(icon).toContain("<desc");
    expect(`${fox}\n${icon}`).not.toMatch(/base64|<image\b/i);
    expect(fox).not.toMatch(/<rect\b[^>]*(width="(?:100%|320|256)"|height="(?:100%|220|256)")[^>]*fill=/i);
  });
});

describe("reducers and benchmarks", () => {
  it("preserves critical developer command signals and raw recovery hints", () => {
    const tsc = compressOutput("tsc --noEmit", "src/app.ts(12,7): error TS2322: Type 'string' is not assignable to type 'number'.\n", "raw-tsc");
    const vitest = compressOutput("npm test", "FAIL tests/app.test.ts > saves user\nAssertionError: expected 1 to be 2\n    at tests/app.test.ts:8:12\n", "raw-vitest");
    const npmInstall = compressOutput("npm install", "npm WARN deprecated left-pad@1.0.0\n3 moderate severity vulnerabilities\nRun npm audit for details\n", "raw-npm");
    const docker = compressOutput("docker logs app", "2026-05-21T00:00:00Z info ok\n2026-05-21T00:00:01Z ERROR connection refused\n", "raw-docker");
    const java = compressOutput("java Main", "Exception in thread \"main\" java.lang.NullPointerException\n\tat com.example.Main.main(Main.java:12)\n", "raw-java");

    expect(tsc.summary).toContain("src/app.ts(12,7)");
    expect(tsc.summary).toContain("Raw log: soturail expand raw-tsc");
    expect(vitest.summary).toContain("saves user");
    expect(vitest.summary).toContain("AssertionError");
    expect(npmInstall.summary).toContain("vulnerabilities");
    expect(docker.summary).toContain("ERROR connection refused");
    expect(java.summary).toContain("NullPointerException");
    expect(java.summary).toContain("Main.java:12");
  });

  it("reduces the default noisy JSON shape while preserving important values", () => {
    const raw = JSON.stringify({
      status: "error",
      message: "Permission denied",
      path: "src/app.ts",
      items: Array.from({ length: 120 }, (_, index) => ({ id: index, ok: index !== 77, error: index === 77 ? "timeout" : null }))
    }, null, 2);
    const reduced = compactJsonToonWithMetrics(raw);

    expect(reduced).not.toBeNull();
    expect(reduced?.text).toContain("Permission denied");
    expect(reduced?.text).toContain("timeout");
    expect(reduced?.text).toContain("src/app.ts");
    expect(reduced?.text.length).toBeLessThan(raw.length);
    expect(reduced?.metrics.arrays_collapsed_count).toBeGreaterThan(0);
  });

  it("reports benchmark categories and separates knowledge structuring from compression", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, "README.md"), "# Project\n\n## Quick start\n");
    await writeFile(path.join(root, "LICENSE"), "MIT\n");
    await writeFile(path.join(root, "package.json"), JSON.stringify({ engines: { node: ">=20" } }));
    await writeFile(path.join(root, ".github", "workflows", "ci.yml"), "name: CI\n");
    const results = await runBenchmarks({ engine: "ts" }, root);
    const report = await fs.readFile(path.join(root, "benchmarks", "reports", "latest.md"), "utf8");
    const categories = [...new Set(results.map((result) => result.category))];
    const json = results.find((result) => result.case_id === "json_tool_payload");
    const rules = results.find((result) => result.category === "knowledge_structuring");

    expect(categories).toEqual(expect.arrayContaining([
      "terminal_reducer",
      "agent_response_compression",
      "knowledge_structuring",
      "cache_stability",
      "native_engine",
      "skill_rail",
      "mcp",
      "context_pack",
      "agent_integration",
      "memory_workflow"
    ]));
    expect(report).toContain("cache_stability");
    expect(report).toContain("Knowledge structuring cases are extraction and validation tasks");
    expect(json?.reduction_percent).toBeGreaterThan(0);
    expect(rules?.compression_ratio_percent).toBeNull();
  });

  it("reports native comparison as unavailable when no native binary exists", async () => {
    const root = await tempRoot();
    const output = await compareEngines(root);
    expect(output).toContain("Native engine not available");
  });
});

describe("agent response compression", () => {
  const verbose = [
    "I think the bug is probably in src/app.ts:12 and it fails with AssertionError.",
    "Security warning: do not run rm -rf or git push automatically.",
    "Run npm test after the fix.",
    "```ts",
    "export const value = 1;",
    "```"
  ].join("\n");

  it("preserves code blocks, commands, paths and security warnings", () => {
    const result = reduceAgentResponse(verbose, "concise");

    expect(result.output).toContain("```ts\nexport const value = 1;\n```");
    expect(result.output).toContain("npm test");
    expect(result.output).toContain("src/app.ts:12");
    expect(result.output).toContain("Security warning");
    expect(result.preserved_security_warnings_count).toBeGreaterThan(0);
  });

  it("creates review, commit and debug shaped output", () => {
    expect(reduceAgentResponse(verbose, "review").output).toContain("High:");
    expect(reduceAgentResponse(verbose, "commit").output).toMatch(/^(fix|feat|docs|test)\(/);
    expect(reduceAgentResponse(verbose, "debug").output).toContain("Symptom:");
  });
});

describe("knowledge to rules", () => {
  it("extracts rules and validates required repository files", async () => {
    const root = await tempRoot();
    await ensureWorkspace(root);
    await writeFile(path.join(root, "README.md"), "# Project\n\n## Quick start\n");
    await writeFile(path.join(root, "LICENSE"), "MIT\n");
    await writeFile(path.join(root, "package.json"), JSON.stringify({ engines: { node: ">=20" } }));
    await writeFile(path.join(root, ".github", "workflows", "ci.yml"), "name: CI\n");
    await writeFile(
      path.join(root, "requirements.md"),
      [
        "# Runtime",
        "- Project must run on Node.js 20 or newer.",
        "- README.md must include a section named Quick start.",
        "- LICENSE must be present.",
        "- .github/workflows/ci.yml is required for CI workflow."
      ].join("\n")
    );

    const ingest = await ingestCommand("requirements.md", { type: "requirements" }, root);
    const listed = await listRules(root);
    const checked = await checkRules(root);

    expect(ingest).toContain("Extracted rules:");
    expect(listed).toContain("Node.js");
    expect(checked).toContain("validator_success_count");
    expect(await fs.readFile(path.join(root, ".soturail", "rules", "rules.yml"), "utf8")).toContain("source_section");
  });
});

describe("stats", () => {
  it("reads local manifests honestly without inventing provider cache hits", async () => {
    const root = await tempRoot();
    await ensureWorkspace(root);
    const rawStore = new RawStore(root);
    await rawStore.appendRunRecord({
      raw_id: "a1",
      path: ".soturail/raw/2026-05-20/a1.log",
      command: "npm test",
      exit_code: 0,
      created_at: "2026-05-20T19:00:00.000Z",
      compressor: "test-reducer",
      raw_tokens_estimated: 80,
      compressed_tokens_estimated: 20
    });
    await rawStore.appendRunRecord({
      raw_id: "b2",
      path: ".soturail/raw/2026-05-20/b2.log",
      command: "npm test",
      exit_code: 1,
      created_at: "2026-05-20T19:01:00.000Z",
      compressor: "test-reducer",
      raw_tokens_estimated: 20,
      compressed_tokens_estimated: 30
    });
    const metrics = new MetricsStore(root);
    await metrics.append({ type: "expand", raw_id: "a1" });
    await metrics.append({ type: "omission_report", details: { reason: "manual omission" } });
    await metrics.append({ type: "doctor_cache", estimated_cache_stability_score: 0.75 });

    const stats = await collectStats(root);
    const formatted = formatStats(stats);

    expect(stats.estimated_raw_tokens).toBe(100);
    expect(stats.estimated_compressed_tokens).toBe(50);
    expect(stats.estimated_reduced_payload_tokens).toBe(50);
    expect(stats.estimated_net_tokens_sent).toBeGreaterThan(50);
    expect(stats.terminal_reducer_estimated_tokens_saved).toBe(60);
    expect(stats.metadata_overhead_tokens).toBe(stats.summary_overhead_tokens);
    expect(stats.net_estimated_tokens_saved).toBe(stats.estimated_raw_tokens - stats.estimated_net_tokens_sent);
    expect(stats.dedupe_recent_window).toBe(10);
    expect(stats.compression_ratio).toBe(2);
    expect(stats.command_count).toBe(2);
    expect(stats.expansion_count).toBe(1);
    expect(stats.manual_omission_or_failure_count).toBe(2);
    expect(stats.estimated_cache_stability_score).toBe(0.75);
    expect(stats.provider_cache_hits).toBeNull();
    expect(formatted).toContain("real_provider_cache_hits: not imported");
  });

  it("marks tiny outputs ineffective when metadata overhead is larger than the raw output", async () => {
    const root = await tempRoot();
    await ensureWorkspace(root);
    await new RawStore(root).appendRunRecord({
      raw_id: "tiny",
      path: ".soturail/raw/2026-05-21/tiny.log",
      command: "node -e \"console.log('ok')\"",
      exit_code: 0,
      created_at: "2026-05-21T12:00:00.000Z",
      compressor: "generic-stream",
      raw_tokens_estimated: 1,
      compressed_tokens_estimated: 2
    });

    const stats = await collectStats(root);
    const formatted = formatStats(stats);

    expect(stats.compression_effective).toBe(false);
    expect(stats.small_output_warning).toBe(true);
    expect(formatted).toContain("Compression was not effective for this small command");
  });
});
