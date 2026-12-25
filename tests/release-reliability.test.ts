import { promises as fs } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ensureWorkspace } from "../src/core/config.js";
import { buildProgram, isCliEntrypoint } from "../src/cli.js";
import { auditGates, parseAudit, runReleasePreflight, verifyPackedPackage } from "../src/core/release-preflight.js";
import { selfDoctor, writeSelfReport } from "../src/core/self-dogfood.js";
import { SOTURAIL_VERSION } from "../src/core/version.js";
import { makeSotuRailLikeFixture, tempRoot, writeFile } from "./helpers/workspace.js";

describe("self dogfooding", () => {
  it("exposes the self command in the CLI", async () => {
    const program = await buildProgram();
    expect(program.commands.map((command) => command.name())).toContain("self");
  });

  it("self doctor succeeds in a SotuRail-like fixture", async () => {
    const root = await makeSotuRailLikeFixture();
    const result = await selfDoctor(root);

    expect(result.ok).toBe(true);
    expect(result.package_name).toBe("soturail");
  });

  it("self doctor fails outside a SotuRail-like fixture", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, "package.json"), JSON.stringify({ name: "not-soturail" }));
    const result = await selfDoctor(root);

    expect(result.ok).toBe(false);
    expect(result.missing.length).toBeGreaterThan(0);
  });

  it("writes a cache-friendly self report with stable information before dynamic metadata", async () => {
    const root = await makeSotuRailLikeFixture();
    await ensureWorkspace(root);
    const doctor = await selfDoctor(root);
    const reportPath = await writeSelfReport({
      root,
      doctor,
      index: { indexed_files_count: 7, ignored_files_count: 2, ignored_directories_count: 1 },
      build: { ok: true, exit_code: 0, raw_id: "build123", raw_tokens: 2, reduced_tokens: 10, summary: "" },
      test: { ok: true, exit_code: 0, raw_id: "test123", raw_tokens: 2, reduced_tokens: 10, summary: "" },
      bench: { ok: true, raw_id: "bench123", cases_count: 1, summary: "cases_count: 1", results: [] },
      errors: []
    });
    const report = await fs.readFile(reportPath, "utf8");

    expect(path.normalize(reportPath)).toContain(path.normalize(".soturail/reports/self-dogfood.md"));
    expect(report.indexOf("## Stable Project Description")).toBeLessThan(report.indexOf("## Dynamic Execution Data"));
    expect(report).toContain("package_name: soturail");
    expect(report).toContain("build_raw_id: build123");
  });
});

describe("release reliability", () => {
  it("keeps CLI version output in sync with package.json", async () => {
    const packageJson = JSON.parse(await fs.readFile(path.join(process.cwd(), "package.json"), "utf8")) as { version: string };
    const program = await buildProgram();

    expect(SOTURAIL_VERSION).toBe(packageJson.version);
    expect(program.version()).toBe(packageJson.version);
  });

  it("recognizes the CLI entrypoint through canonical paths", async () => {
    const root = await tempRoot();
    const current = path.join(root, "real", "cli.js");
    const linked = path.join(root, "linked", "cli.js");
    await writeFile(current, "console.log('fixture');\n");

    let invoked = current;
    try {
      await fs.mkdir(path.dirname(linked), { recursive: true });
      await fs.symlink(current, linked);
      invoked = linked;
    } catch {
      invoked = current;
    }

    expect(isCliEntrypoint(invoked, current)).toBe(true);
  });

  it("fails preflight when package and CLI versions differ", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, "package.json"), JSON.stringify({ name: "soturail", version: "1.2.3" }, null, 2));
    await writeFile(path.join(root, "package-lock.json"), JSON.stringify({
      name: "soturail",
      version: "1.2.3",
      lockfileVersion: 3,
      packages: { "": { name: "soturail", version: "1.2.3" } }
    }, null, 2));
    await writeFile(path.join(root, "README.md"), "npx soturail --help\nnpm install -g soturail\nsoturail --version\n");
    await writeFile(path.join(root, "CHANGELOG.md"), "## [1.2.3]\n");
    await writeFile(path.join(root, "docs", "releases", "RELEASE_NOTES_v1.2.3.md"), "# Notes\n");
    await writeFile(path.join(root, "LICENSE"), "MIT\n");
    await writeFile(
      path.join(root, "dist", "cli.js"),
      "if (process.argv.includes('--version')) console.log('1.2.2');\n"
    );

    const result = await runReleasePreflight(root, { runAudit: false, runPack: false });

    expect(result.ok).toBe(false);
    expect(result.gates.find((gate) => gate.id === "cli_version")?.ok).toBe(false);
  });

  it("has current release metadata, changelog entry and lockfile version sync", async () => {
    const root = process.cwd();
    const packageJson = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8")) as { version: string };
    const packageLock = JSON.parse(await fs.readFile(path.join(root, "package-lock.json"), "utf8")) as {
      version: string;
      packages: { "": { version: string } };
    };
    const changelog = await fs.readFile(path.join(root, "CHANGELOG.md"), "utf8");
    const releaseNotes = path.join("docs", "releases", `RELEASE_NOTES_v${packageJson.version}.md`);

    expect(packageJson.version).toBe(SOTURAIL_VERSION);
    expect(packageLock.version).toBe(packageJson.version);
    expect(packageLock.packages[""].version).toBe(packageJson.version);
    await expect(fs.access(path.join(root, releaseNotes))).resolves.toBeUndefined();
    expect(changelog).toContain(`## [${packageJson.version}]`);
  });

  it("requires release notes and changelog entries during preflight", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, "package.json"), JSON.stringify({ name: "soturail", version: "9.9.9" }, null, 2));
    await writeFile(path.join(root, "package-lock.json"), JSON.stringify({
      name: "soturail",
      version: "9.9.9",
      lockfileVersion: 3,
      packages: { "": { name: "soturail", version: "9.9.9" } }
    }, null, 2));
    await writeFile(path.join(root, "README.md"), "npx soturail --help\nnpm install -g soturail\nsoturail --version\n");
    await writeFile(path.join(root, "LICENSE"), "MIT\n");
    await writeFile(path.join(root, "CHANGELOG.md"), "## [9.9.8]\n");
    await writeFile(path.join(root, "dist", "cli.js"), "if (process.argv.includes('--version')) console.log('9.9.9');\n");

    const result = await runReleasePreflight(root, { runAudit: false, runPack: false });

    expect(result.ok).toBe(false);
    expect(result.gates.find((gate) => gate.id === "changelog_entry")?.ok).toBe(false);
    expect(result.gates.find((gate) => gate.id === "release_notes")?.ok).toBe(false);
  });

  // The live advisory state is checked by the Security and release workflows and by `release check`:
  // a newly published advisory is not a regression of the commit under test.
  it("blocks release on runtime findings and on an audit that did not answer", () => {
    const clean = parseAudit(JSON.stringify({ vulnerabilities: {}, metadata: { vulnerabilities: { total: 0 } } }));
    const finding = parseAudit(JSON.stringify({ vulnerabilities: { zod: {} }, metadata: { vulnerabilities: { total: 1 } } }));
    const registryError = parseAudit(JSON.stringify({ message: "request to registry failed", error: { summary: "" } }));
    expect(auditGates(clean, clean)).toMatchObject({ runtimeOk: true, fullOk: true });
    expect(auditGates(clean, finding)).toMatchObject({ runtimeOk: true, fullOk: true, fullDetails: expect.stringContaining("dev-only: zod") });
    expect(auditGates(finding, finding)).toMatchObject({ runtimeOk: false, fullOk: false, runtimeDetails: expect.stringContaining("zod") });
    for (const unknown of [registryError, parseAudit("<html>502</html>"), parseAudit("")]) {
      expect(auditGates(unknown, unknown)).toMatchObject({ runtimeOk: false, fullOk: false, runtimeDetails: expect.stringContaining("unknown") });
      expect(auditGates(clean, unknown)).toMatchObject({ fullOk: false });
    }
  });

  it("keeps the npm pack release gates clean", async () => {
    const result = await runReleasePreflight(process.cwd(), { runAudit: false, runPack: true });
    const packedGate = result.gates.find((gate) => gate.id === "packed_package_cli_version");

    expect(result.gates.find((gate) => gate.id === "npm_pack_no_raw_logs")?.ok).toBe(true);
    expect(result.gates.find((gate) => gate.id === "required_github_files_present")?.ok).toBe(true);
    expect(packedGate?.ok, packedGate?.details).toBe(true);
    expect(packedGate?.details).toContain("strategy=installed_tarball_cli_no_npx_no_global");
    expect(packedGate?.details).toContain("help_exit_code=0");
    // Build (prepack) and a tarball install; slow Windows runners needed over 120 s. The budget
    // guards against hangs; it is not a performance assertion.
  }, 240000);

  it("detects stale CLI metadata inside a packed tarball", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, "package.json"), JSON.stringify({
      name: "soturail",
      version: "1.2.3",
      type: "module",
      bin: { soturail: "dist/cli.js" },
      files: ["dist", "README.md", "LICENSE"]
    }, null, 2));
    await writeFile(path.join(root, "README.md"), "# Fixture\n");
    await writeFile(path.join(root, "LICENSE"), "MIT\n");
    await writeFile(path.join(root, "dist", "core", "version.js"), "export const SOTURAIL_VERSION = \"1.2.2\";\n");
    await writeFile(path.join(root, "dist", "cli.js"), "#!/usr/bin/env node\nconsole.log('1.2.2');\n");

    const result = await verifyPackedPackage(root, "soturail", "1.2.3");

    expect(result.ok).toBe(false);
    expect(result.details).toContain("expected 1.2.3");
    expect(result.details).toContain("strategy=installed_tarball_cli_no_npx_no_global");
    expect(result.details).toContain("npx_usage=none");
  }, 40000);

  it("does not accept a fake global or cached CLI when the packed CLI is stale", async () => {
    const root = await tempRoot();
    const fakeBin = path.join(root, "fake-bin");
    await fs.mkdir(fakeBin, { recursive: true });
    if (process.platform === "win32") {
      await writeFile(path.join(fakeBin, "soturail.cmd"), "@echo off\r\necho 1.2.3\r\n");
      await writeFile(path.join(fakeBin, "npx.cmd"), "@echo off\r\necho 1.2.3\r\n");
    } else {
      await writeFile(path.join(fakeBin, "soturail"), "#!/usr/bin/env sh\necho 1.2.3\n");
      await writeFile(path.join(fakeBin, "npx"), "#!/usr/bin/env sh\necho 1.2.3\n");
      await fs.chmod(path.join(fakeBin, "soturail"), 0o755);
      await fs.chmod(path.join(fakeBin, "npx"), 0o755);
    }
    await writeFile(path.join(root, "package.json"), JSON.stringify({
      name: "soturail",
      version: "1.2.3",
      type: "module",
      bin: { soturail: "dist/cli.js" },
      files: ["dist", "README.md", "LICENSE"]
    }, null, 2));
    await writeFile(path.join(root, "README.md"), "# Fixture\n");
    await writeFile(path.join(root, "LICENSE"), "MIT\n");
    await writeFile(path.join(root, "dist", "core", "version.js"), "export const SOTURAIL_VERSION = \"1.2.2\";\n");
    await writeFile(path.join(root, "dist", "cli.js"), "#!/usr/bin/env node\nconsole.log('1.2.2');\n");
    const oldPath = process.env.PATH;
    process.env.PATH = `${fakeBin}${path.delimiter}${oldPath ?? ""}`;
    try {
      const result = await verifyPackedPackage(root, "soturail", "1.2.3");

      expect(result.ok).toBe(false);
      expect(result.cliVersion).toBe("1.2.2");
      expect(result.details).toContain("global_cli_usage=none");
      expect(result.details).toContain("npx_usage=none");
    } finally {
      process.env.PATH = oldPath;
    }
  }, 40000);
});

describe("stale generated text checks", () => {
  it("does not mention the old MCP transport version in runtime source", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "src", "commands", "mcp.ts"), "utf8");

    expect(source).toContain("Only --transport stdio is currently supported.");
    expect(source).not.toContain("Only --transport stdio is supported in v0.3.0.");
  });
});

describe("documentation files", () => {
  it("includes Windows, Skill Rail, Workflow Rail and required GitHub files", async () => {
    const root = process.cwd();

    await expect(fs.access(path.join(root, "docs", "getting-started", "windows.md"))).resolves.toBeUndefined();
    await expect(fs.access(path.join(root, "docs", "rails", "skills", "skill-rail.md"))).resolves.toBeUndefined();
    await expect(fs.access(path.join(root, "docs", "rails", "harness", "workflow-rail.md"))).resolves.toBeUndefined();
    await expect(fs.access(path.join(root, ".gitattributes"))).resolves.toBeUndefined();
    await expect(fs.access(path.join(root, ".github", "workflows", "ci.yml"))).resolves.toBeUndefined();
    await expect(fs.access(path.join(root, ".github", "ISSUE_TEMPLATE", "bug_report.md"))).resolves.toBeUndefined();
    await expect(fs.access(path.join(root, ".github", "ISSUE_TEMPLATE", "feature_request.md"))).resolves.toBeUndefined();
    await expect(fs.access(path.join(root, ".github", "pull_request_template.md"))).resolves.toBeUndefined();
  });
});
