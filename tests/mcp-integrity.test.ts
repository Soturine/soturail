import { spawn } from "node:child_process";
import { once } from "node:events";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { afterEach, describe, expect, it } from "vitest";
import { appendJsonl, ensureWorkspace, getWorkspacePaths } from "../src/core/config.js";
import { callMcpTool } from "../src/core/mcp-tools.js";
import { createMcpServer, handleLegacyMcpMessage, mcpManifest, mcpSmoke } from "../src/core/mcp-server.js";
import { rawDoctor, rawSensitivity } from "../src/core/raw-lifecycle.js";
import { bundledSkillsDir } from "../src/core/skill-model.js";
import type { RawRunRecord } from "../src/core/raw-store.js";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })));
});

describe("modern MCP surface", () => {
  it("uses the official 2026 SDK path with typed schemas and legacy negotiation", async () => {
    const root = await temporaryProject();
    const manifest = await mcpManifest("1.5.0");
    const server = await createMcpServer(root, "1.5.0");
    const legacy = await handleLegacyMcpMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }, root, "1.5.0");

    expect(manifest.protocol).toBe("2026-07-28");
    expect(manifest.sdk).toBe("@modelcontextprotocol/server@2");
    expect(manifest.tools.every((tool) => Boolean((tool.inputSchema as { properties?: unknown }).properties))).toBe(true);
    expect(JSON.stringify(manifest.tools)).not.toContain("allow_raw");
    expect(legacy.result.protocolVersion).toBe("2024-11-05");
    expect(server).toBeDefined();
    await server.close().catch(() => undefined);
    await expect(mcpSmoke(root, "1.5.0")).resolves.toMatchObject({ ok: true });
  });

  it("serves the bundled Skills, and nothing else, through the MCP Skills extension over stdio", async () => {
    const root = await temporaryProject();
    await fs.mkdir(path.join(root, ".agents", "skills", "unvetted"), { recursive: true });
    await fs.writeFile(path.join(root, ".agents", "skills", "unvetted", "SKILL.md"), "---\nname: unvetted\ndescription: Project skill nobody reviewed.\n---\n\nBody\n");
    const capabilities = { extensions: { "io.modelcontextprotocol/skills": {} } };
    const [discovery, list, core, escape, tools] = await callStdio(root, [
      ["server/discover", {}], ["skills/list", {}], ["resources/read", { uri: "skill://soturail-core/SKILL.md" }], ["resources/read", { uri: "skill://soturail-core/../../package.json" }], ["tools/list", {}]
    ], capabilities);

    expect(discovery.result.capabilities.extensions).toHaveProperty(["io.modelcontextprotocol/skills"]);
    const bundled = (await fs.readdir(bundledSkillsDir())).sort();
    expect(list.result.skills.map((skill: { frontmatter: { name: string } }) => skill.frontmatter.name).sort()).toEqual(bundled);
    expect(core.result.contents[0].text).toBe(await fs.readFile(path.join(bundledSkillsDir(), "soturail-core", "SKILL.md"), "utf8"));
    expect(escape.error.message).toContain("not found");
    expect(tools.result.tools.map((tool: { name: string }) => tool.name)).toContain("soturail.skills.list");
  });

  it("rejects caller raw self-authorization and only returns redacted content", async () => {
    const root = await temporaryProject();
    const record = await rawFixture(root, "GITHUB_TOKEN=ghp_abcdefghijklmnopqrstuvwxyz123456\n");

    await expect(callMcpTool("soturail.expand", { raw_id: record.raw_id, allow_raw: true }, root)).rejects.toThrow();
    const redacted = await callMcpTool("soturail.expand", { raw_id: record.raw_id }, root);
    expect(redacted).toContain("[REDACTED]");
    expect(redacted).not.toContain("ghp_abcdefghijklmnopqrstuvwxyz123456");
  });

  it("keeps raw paths bound to the canonical raw directory", async () => {
    const root = await temporaryProject();
    const record = await rawFixture(root, "safe log\n");
    const doctor = await rawDoctor(root);
    const sensitivity = await rawSensitivity(record.raw_id, root);

    expect(doctor).toEqual({ ok: true, findings: [], records: 1 });
    expect(sensitivity).toMatchObject({ rawId: record.raw_id, sensitivity: "normal", containsProbableSecrets: false });
  });
});

/** Drive the built server the way a host does and return the responses in request order. */
async function callStdio(root: string, requests: Array<[method: string, params: Record<string, unknown>]>, clientCapabilities: Record<string, unknown>): Promise<any[]> {
  const child = spawn(process.execPath, [path.resolve("dist/cli.js"), "mcp", "serve"], { cwd: root, stdio: ["pipe", "pipe", "ignore"], windowsHide: true });
  const _meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientInfo": { name: "fixture", version: "1" }, "io.modelcontextprotocol/clientCapabilities": clientCapabilities };
  const responses = new Map<number, unknown>();
  requests.forEach(([method, params], id) => child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params: { ...params, _meta } })}\n`));
  for await (const line of createInterface({ input: child.stdout })) {
    const message = JSON.parse(line) as { id?: number };
    if (message.id !== undefined) responses.set(message.id, message);
    if (responses.size === requests.length) break;
  }
  const exited = once(child, "exit");
  child.kill();
  await exited;
  return requests.map((_, id) => responses.get(id));
}

async function temporaryProject(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-mcp-"));
  temporaryDirectories.push(root);
  await fs.writeFile(path.join(root, "README.md"), "# Fixture\n", "utf8");
  await ensureWorkspace(root);
  return root;
}

async function rawFixture(root: string, content: string): Promise<RawRunRecord> {
  const paths = getWorkspacePaths(root);
  const rawId = "a1b2c3d4";
  const dir = path.join(paths.rawDir, "2026-08-23");
  const file = path.join(dir, `${rawId}.log`);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(file, content, "utf8");
  const record: RawRunRecord = {
    raw_id: rawId,
    path: path.relative(root, file),
    command: "fixture",
    exit_code: 0,
    created_at: "2026-08-23T00:00:00.000Z",
    compressor: "fixture",
    raw_tokens_estimated: 1,
    compressed_tokens_estimated: 1,
    sensitivity: content.includes("ghp_") ? "sensitive" : "normal",
    redaction_version: "soturail-redaction.v1",
    contains_probable_secrets: content.includes("ghp_"),
    workspace_fingerprint: "fixture",
    retention_policy: "fixture"
  };
  await appendJsonl(paths.rawIndex, record);
  return record;
}

describe("MCP host configuration snippet", () => {
  it("includes a host-native mcpServers entry pinned to this release", async () => {
    const { mcpConfig } = await import("../src/core/agent-exporter.js");
    const { SOTURAIL_VERSION } = await import("../src/core/version.js");
    for (const agent of ["claude", "cursor", "generic"] as const) {
      const config = mcpConfig(agent) as { mcpServers: { soturail: { command: string; args: string[] } }; safety: unknown };
      expect(config.mcpServers.soturail.command).toBe("npx");
      expect(config.mcpServers.soturail.args).toEqual(["-y", `soturail@${SOTURAIL_VERSION}`, "mcp", "serve", "--transport", "stdio"]);
      expect(config.safety).toBeDefined();
    }
  });
});
