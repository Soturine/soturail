import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { installHooks, uninstallHooks } from "../src/commands/hooks.js";
import { runInit } from "../src/commands/init.js";
import { writeReleaseNotesSkeleton } from "../src/commands/release.js";
import { installAgent, uninstallAgent } from "../src/core/agent-exporter.js";
import { baselineSnapshot } from "../src/core/baseline-snapshot.js";
import { ensureWorkspace } from "../src/core/config.js";

let base: string;
let root: string;
let outside: string;
beforeEach(async () => {
  base = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-install-"));
  root = path.join(base, "project");
  outside = path.join(base, "outside");
  await fs.mkdir(root);
  await fs.mkdir(outside);
});
afterEach(async () => { await fs.rm(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });

const link = async (at: string, to = outside) => {
  await fs.mkdir(path.dirname(path.join(root, at)), { recursive: true });
  await fs.symlink(to, path.join(root, at), process.platform === "win32" ? "junction" : "dir");
};
const read = (file: string) => fs.readFile(path.join(root, file), "utf8");

describe("installing into a project", () => {
  it.each<[string, string, () => Promise<unknown>]>([
    ["hooks install", ".claude", () => installHooks("claude", {}, root)],
    ["hooks install", ".claude/hooks", () => installHooks("claude", {}, root)],
    ["hooks uninstall", ".claude", () => uninstallHooks("claude", root)],
    ["agents install", ".cursor", () => installAgent("cursor", {}, root)],
    ["init --with-docs", "docs", () => runInit(root, { withDocs: true })],
    ["release notes", "docs", () => writeReleaseNotesSkeleton("9.9.9", root)],
    ["any command", ".soturail", () => ensureWorkspace(root)],
    ["any command", ".soturail/raw", () => ensureWorkspace(root)]
  ])("%s refuses %s when it is a link that leaves the project", async (_name, at, run) => {
    await link(at);
    await expect(run()).rejects.toThrow(/link to a location outside the project/);
    expect(await fs.readdir(outside)).toEqual([]);
  });

  // Windows needs a privilege to create links to files.
  describe.skipIf(process.platform === "win32")("with links to files", () => {
    const fileLink = async (at: string, to: string) => {
      await fs.mkdir(path.dirname(path.join(root, at)), { recursive: true });
      await fs.symlink(path.join(outside, to), path.join(root, at));
    };
    it.each<[string, () => Promise<unknown>]>([
      ["AGENTS.md", () => installHooks("codex", {}, root)],
      [".claude/settings.json", () => installHooks("claude", {}, root)],
      ["CLAUDE.md", () => installAgent("claude", {}, root)],
      ["AGENTS.md", () => runInit(root, { withDocs: true })]
    ])("refuses %s when it is a link to a file that does not exist yet", async (at, run) => {
      await fileLink(at, "authorized_keys");
      await expect(run()).rejects.toThrow(/link to a location outside the project/);
      expect(await fs.readdir(outside)).toEqual([]);
    });

    it("refuses a backup name that is a link", async () => {
      await fs.writeFile(path.join(root, "AGENTS.md"), "mine\n");
      await fileLink("AGENTS.md.soturail.bak", "copy");
      for (const run of [() => installHooks("codex", {}, root), () => installAgent("codex", {}, root)]) await expect(run()).rejects.toThrow(/link to a location outside/);
      expect(await fs.readdir(outside)).toEqual([]);
      await fs.writeFile(path.join(outside, "copy"), "foreign\n");
      await expect(uninstallAgent("codex", {}, root)).rejects.toThrow(/link to a location outside/);
      expect(await read("AGENTS.md")).toBe("mine\n");
    });
  });

  it("hooks uninstall does not delete through a link", async () => {
    await fs.writeFile(path.join(outside, "soturail.cjs"), "// SotuRail of another project\n");
    await link(".claude/hooks");
    await expect(uninstallHooks("claude", root)).rejects.toThrow(/link to a location outside the project/);
    expect(await fs.readdir(outside)).toEqual(["soturail.cjs"]);
  });

  it("hooks uninstall keeps the line endings of the file", async () => {
    await fs.writeFile(path.join(root, "AGENTS.md"), "one\r\ntwo\r\n");
    await installHooks("codex", {}, root);
    await uninstallHooks("codex", root);
    expect(await read("AGENTS.md")).toBe("one\r\ntwo\r\n");
  });

  it("follows a link that stays in the project", async () => {
    await fs.mkdir(path.join(root, "config", "claude"), { recursive: true });
    await link(".claude", path.join(root, "config", "claude"));
    await installHooks("claude", {}, root);
    expect(await read("config/claude/settings.json")).toContain("soturail.cjs");
  });

  it("agents install owns only its block, and uninstall gives the file back", async () => {
    await fs.writeFile(path.join(root, "AGENTS.md"), "original\r\n");
    await installAgent("codex", {}, root);
    const installed = await read("AGENTS.md");
    expect(installed.startsWith("original\r\n\r\n<!-- soturail:begin -->\r\n")).toBe(true);
    expect(installed.replace(/\r\n/g, "")).not.toContain("\n");
    expect((await installAgent("codex", {}, root)).lines).toContain("Unchanged AGENTS.md");
    // The user goes on editing around the block; an outdated block is replaced in place.
    await fs.writeFile(path.join(root, "AGENTS.md"), `top\r\n${installed.replace("## When it helps", "## Old heading")}bottom\r\n`);
    await installAgent("codex", {}, root);
    expect(await read("AGENTS.md")).toBe(`top\r\n${installed}bottom\r\n`);
    expect((await fs.readdir(root)).filter((file) => file.includes(".bak"))).toEqual(["AGENTS.md.soturail.bak"]);
    await uninstallAgent("codex", {}, root);
    expect(await read("AGENTS.md")).toBe("top\r\noriginal\r\nbottom\r\n");
    // The backup is older than the file now: a second uninstall must not bring it back.
    expect(await uninstallAgent("codex", {}, root)).toContain("Nothing installed in AGENTS.md");
    expect(await read("AGENTS.md")).toBe("top\r\noriginal\r\nbottom\r\n");
  });

  it("agents uninstall removes a file that has only the block", async () => {
    await installAgent("claude", {}, root);
    await uninstallAgent("claude", {}, root);
    await expect(read("CLAUDE.md")).rejects.toThrow(/ENOENT/);
  });

  it("agents install refuses broken markers", async () => {
    const broken = "mine\n<!-- soturail:begin -->\nno end\n";
    await fs.writeFile(path.join(root, "AGENTS.md"), broken);
    await expect(installAgent("codex", {}, root)).rejects.toThrow(/markers are incomplete/);
    expect(await read("AGENTS.md")).toBe(broken);
  });

  it("agents install and uninstall handle a file that 2.0 replaced whole", async () => {
    await installAgent("codex", {}, root);
    const whole = (await read("AGENTS.md")).replace(/<!-- soturail:(begin|end) -->\n/g, "");
    await fs.writeFile(path.join(root, "AGENTS.md"), `${whole}\nadded by the user\n`);
    await installAgent("codex", {}, root);
    const text = await read("AGENTS.md");
    expect([text.match(/# SotuRail/g)?.length, text.endsWith("\nadded by the user\n")]).toEqual([1, true]);

    // The user's own text is only in the backup: both ways out of the old install must give it back.
    await fs.writeFile(path.join(root, "AGENTS.md.soturail.bak"), "original\n");
    for (const upgrade of [false, true]) {
      await fs.writeFile(path.join(root, "AGENTS.md"), whole);
      if (upgrade) expect((await installAgent("codex", {}, root)).lines.join("\n")).toContain("What it had before is in AGENTS.md.soturail.bak");
      await uninstallAgent("codex", {}, root);
      expect(await read("AGENTS.md")).toBe("original\n");
    }
  });

  it("hooks install leaves the file alone when the backup cannot be created", async () => {
    await fs.writeFile(path.join(root, "AGENTS.md"), "original\n");
    await fs.mkdir(path.join(root, "AGENTS.md.soturail.bak"));
    await expect(installHooks("codex", {}, root)).rejects.toThrow();
    expect(await read("AGENTS.md")).toBe("original\n");
  });
});

describe("starting npm", () => {
  it("does not split a directory name that contains &", async () => {
    // No space in the name: with one, Node would add quotes and hide the problem from cmd.exe.
    const directory = path.join(base, "a&b");
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, "package.json"), JSON.stringify({ name: "x", version: "1.0.0" }));
    const { report } = await baselineSnapshot(directory, "pack");
    expect(report.artifacts.some((item) => item.endsWith("x-1.0.0.tgz")), JSON.stringify(report.warnings)).toBe(true);
  });
});
