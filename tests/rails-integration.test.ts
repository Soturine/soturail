import { promises as fs } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildAllContextPacks, buildContextPack } from "../src/core/context-pack.js";
import { ensureWorkspace } from "../src/core/config.js";
import { handleLegacyMcpMessage as handleMcpMessage, mcpDoctor, mcpManifest, mcpSmoke } from "../src/core/mcp-server.js";
import { readMcpResource } from "../src/core/mcp-resources.js";
import { agentDoctor, exportAgents, installAgent, mcpConfig } from "../src/core/agent-exporter.js";
import { formatAgentList } from "../src/core/agent-registry.js";
import { createSkill, renderSkillList } from "../src/core/skill-store.js";
import { exportSkills } from "../src/core/skill-exporter.js";
import { validateSkills } from "../src/core/skill-validator.js";
import { exportHook, hooksDoctor, installHooks, promptOnly } from "../src/commands/hooks.js";
import { runIndex } from "../src/commands/index.js";
import { approveMemory, listMemory, proposeMemory, rejectMemory } from "../src/commands/memory.js";
import { runInit } from "../src/commands/init.js";
import { executeRunCommand } from "../src/commands/run.js";
import { collectStats, formatStats } from "../src/commands/stats.js";
import { SOTURAIL_VERSION } from "../src/core/version.js";
import { closeWorkflow, createWorkflow, cleanupClosedWorkflows, listWorkflows, planWorkflow, readWorkflow, renderWorkflow, renderWorkflowList, startWorkflow, verifyWorkflow } from "../src/core/workflow-store.js";
import { drainedPassThrough, tempRoot, writeFile } from "./helpers/workspace.js";

describe("hooks", () => {
  it("prints safe modes and next steps from doctor", async () => {
    const root = await tempRoot();
    const output = await hooksDoctor(root);

    expect(output).toContain("safe_modes:");
    expect(output).toContain("- claude: safe-hooks, mcp");
    expect(output).toContain("soturail hooks install --agent claude --mode safe-hooks --dry-run");
    expect(output).toContain("Review generated hooks before enabling.");
  });

  it("supports dry-run, prompt-only output and backup creation", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, "AGENTS.md"), "existing\n");
    const dryRun = await installHooks("codex", { dryRun: true }, root);
    expect(dryRun).toContain("Would update AGENTS.md");
    expect(await fs.readFile(path.join(root, "AGENTS.md"), "utf8")).toBe("existing\n");

    const installed = await installHooks("codex", {}, root);
    const prompt = await promptOnly("codex");

    expect(installed).toContain("Create backup AGENTS.md.soturail.bak");
    expect(await fs.readFile(path.join(root, "AGENTS.md.soturail.bak"), "utf8")).toBe("existing\n");
    expect(prompt).toContain("Use soturail index");
  });

  it("generates a conservative Claude hook template with destructive command guard", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, ".claude", "settings.json"), "{\"existing\":true}\n");
    const dryRun = await installHooks("claude", { dryRun: true }, root);
    const newShapeDryRun = await installHooks("claude", { dryRun: true, mode: "safe-hooks" }, root);
    expect(dryRun).toContain("Would write .claude/settings.json");
    expect(dryRun).toContain("Would write .claude/hooks/soturail-pre-tool-use.js");
    expect(newShapeDryRun).toContain("--mode safe-hooks");

    const installed = await installHooks("claude", {}, root);
    const exported = await exportHook("claude", root);
    const hook = await fs.readFile(path.join(root, ".claude", "hooks", "soturail-pre-tool-use.js"), "utf8");
    const backup = await fs.readFile(path.join(root, ".claude", "settings.json.soturail.bak"), "utf8");

    expect(installed).toContain("Claude hook template is conservative");
    expect(exported).toContain(".soturail/exports/hooks/claude.md");
    expect(backup).toContain("existing");
    expect(hook).toContain("git push");
    expect(hook).toContain("SotuRail blocked a destructive Claude shell command");
  });
});

describe("agent integrations", () => {
  it("lists profiles and exports all supported agent targets", async () => {
    const root = await tempRoot();
    const list = formatAgentList();
    const cleanDoctor = await agentDoctor(root);
    const exported = await exportAgents("all", root);
    const doctor = await agentDoctor(root);

    expect(list).toContain("agents_count: 12");
    expect(list).toContain("- antigravity [low]");
    expect(list).toContain("- deepagents-js [medium]");
    expect(exported.written).toContain(path.normalize(".soturail/exports/agents/claude/CLAUDE.md"));
    expect(exported.written).toContain(path.normalize(".soturail/exports/agents/codex/AGENTS.md"));
    expect(exported.written).toContain(path.normalize(".soturail/exports/agents/gemini/GEMINI.md"));
    expect(exported.written).toContain(path.normalize(".soturail/exports/agents/cursor/cursor-rules.md"));
    expect(exported.written).toContain(path.normalize(".soturail/exports/agents/antigravity/prompt-only.md"));
    expect(exported.written).toContain(path.normalize(".soturail/exports/agents/deepagents/deepagents.md"));
    expect(exported.written).toContain(path.normalize(".soturail/exports/agents/deepagents-js/deepagents-js.md"));
    expect(cleanDoctor).toContain("SotuRail Agent Integration Doctor");
    expect(cleanDoctor).toContain(`version: ${SOTURAIL_VERSION}`);
    expect(cleanDoctor).toContain("workspace: ready");
    expect(cleanDoctor).toContain("context_packs:");
    for (const agent of ["claude", "codex", "gemini", "gemini-legacy", "cursor", "antigravity", "generic", "opencode", "amp", "kiro", "deepagents", "deepagents-js"]) {
      expect(cleanDoctor).toContain(agent);
    }
    expect(cleanDoctor).toContain("Next steps:");
    expect(cleanDoctor).toContain("- soturail agents export --agent all");
    expect(cleanDoctor).toContain("- soturail mcp smoke");
    expect(doctor).toContain("context_packs: ready");
    expect(doctor).toContain("safe_default: true");
    expect(doctor).toContain("exports:");
  });

  it("keeps install dry-runs local and creates backups before overwriting", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, "AGENTS.md"), "existing codex guidance\n");
    const dryRun = await installAgent("codex", { dryRun: true, mode: "prompt-only" }, root);
    expect(dryRun.lines.join("\n")).toContain("Would write AGENTS.md");
    expect(dryRun.lines.join("\n")).toContain("Would create backup AGENTS.md.soturail.bak");
    expect(dryRun.lines.join("\n")).toContain("Policy warnings:");
    expect(dryRun.lines.join("\n")).toContain("Apply after review:");
    expect(await fs.readFile(path.join(root, "AGENTS.md"), "utf8")).toBe("existing codex guidance\n");

    const installed = await installAgent("codex", { mode: "prompt-only" }, root);
    expect(installed.lines.join("\n")).toContain("Create backup AGENTS.md.soturail.bak");
    await expect(fs.access(path.join(root, "AGENTS.md.soturail.bak"))).resolves.toBeUndefined();
  });
});

describe("skill rail", () => {
  it("creates, validates and exports a Claude skill", async () => {
    const root = await tempRoot();
    const skill = await createSkill("Demo Skill", root);
    const validation = await validateSkills(root);
    const exported = await exportSkills("claude", root);

    expect(skill.metadata.id).toBe("demo-skill");
    expect(validation.ok).toBe(true);
    expect(exported).toContain(".soturail");
    await expect(fs.access(path.join(root, ".soturail", "exports", "skills", "claude", "demo-skill.md"))).resolves.toBeUndefined();
  });

  it("creates a richer starter skill and renders readable list output", async () => {
    const root = await tempRoot();
    const emptyList = renderSkillList([], root);
    const skill = await createSkill("Demo Skill", root);
    const validation = await validateSkills(root);
    const listOutput = renderSkillList([skill], root);
    const yaml = await fs.readFile(path.join(root, ".soturail", "skills", "demo-skill", "skill.yml"), "utf8");
    const markdown = await fs.readFile(path.join(root, ".soturail", "skills", "demo-skill", "SKILL.md"), "utf8");

    expect(emptyList).toContain("No local skills found.");
    expect(emptyList).toContain("soturail skills init <name>");
    expect(validation.ok).toBe(true);
    expect(yaml).toContain("  - generic");
    expect(yaml).toContain("  - summarize");
    expect(yaml).toContain("  - dependency_install");
    expect(markdown).toContain("## Safe Workflow");
    expect(markdown).toContain("## Verification Checklist");
    expect(listOutput).toContain("SotuRail skills");
    expect(listOutput).toContain("skills_count: 1");
    expect(listOutput).toContain("- demo-skill [low]");
    expect(listOutput).toContain("Name: Demo Skill");
    expect(listOutput).toContain("Targets: claude, codex, gemini, cursor, generic");
    expect(listOutput).toContain(`Path: ${path.normalize(path.join(".soturail", "skills", "demo-skill"))}`);
    await expect(fs.access(path.join(root, ".soturail", "skills", "demo-skill", "examples", "README.md"))).resolves.toBeUndefined();
    await expect(fs.access(path.join(root, ".soturail", "skills", "demo-skill", "validators", "README.md"))).resolves.toBeUndefined();
  });
});

describe("context packs", () => {
  it("keeps stable prefix identical when dynamic timestamp changes", async () => {
    const root = await tempRoot();
    await ensureWorkspace(root);
    await writeFile(path.join(root, "AGENTS.md"), "Stable governance\n");
    const first = await buildContextPack("generic", root, { now: "2026-05-21T00:00:00.000Z" });
    const second = await buildContextPack("generic", root, { now: "2026-05-21T00:01:00.000Z" });
    const marker = "<!-- soturail:dynamic-footer -->";

    expect(first.payload.split(marker)[0]).toBe(second.payload.split(marker)[0]);
    expect(first.payload).toContain("## Dynamic Footer");
  });

  it("builds all agent context targets with workflow and MCP summaries", async () => {
    const root = await tempRoot();
    await ensureWorkspace(root);
    await createWorkflow("Context pack task", root, "2026-05-21T00:00:00.000Z");
    const packs = await buildAllContextPacks(root, { now: "2026-05-21T00:00:00.000Z" });

    expect(packs.map((pack) => pack.target)).toEqual(["claude", "codex", "gemini", "cursor", "antigravity", "generic"]);
    expect(packs[0]?.payload).toContain("## Workflow Summary");
    expect(packs[0]?.payload).toContain("## MCP Resource List");
    await expect(fs.access(path.join(root, ".soturail", "context", "antigravity-context.md"))).resolves.toBeUndefined();
  });
});

describe("mcp", () => {
  it("generates a manifest and reads resources without starting the server", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, "ROADMAP.md"), "# Roadmap\n");
    const manifest = await mcpManifest("0.3.0");
    const resource = await readMcpResource("soturail://roadmap", root);
    const response = await handleMcpMessage({ jsonrpc: "2.0", id: 1, method: "resources/list" }, root, "0.3.0");

    expect(manifest.resources.map((item) => item.uri)).toContain("soturail://repo-map");
    expect(resource.text).toContain("Roadmap");
    expect(response.result.resources.length).toBeGreaterThan(0);
  });

  it("handles JSON-RPC smoke messages without exposing shell execution", async () => {
    const root = await tempRoot();
    await ensureWorkspace(root);
    await writeFile(path.join(root, ".soturail", "indexes", "repo-map.json"), JSON.stringify({ kind: "Heuristic Repo Map", files: [] }, null, 2));
    const initialize = await handleMcpMessage({ jsonrpc: "2.0", id: 1, method: "initialize" }, root, "0.3.1");
    const resources = await handleMcpMessage({ jsonrpc: "2.0", id: 2, method: "resources/list" }, root, "0.3.1");
    const repoMap = await handleMcpMessage({
      jsonrpc: "2.0",
      id: 3,
      method: "resources/read",
      params: { uri: "soturail://repo-map" }
    }, root, "0.3.1");
    const tools = await handleMcpMessage({ jsonrpc: "2.0", id: 4, method: "tools/list" }, root, "0.3.1");
    const toolNames = tools.result.tools.map((tool: { name: string }) => tool.name);

    expect(initialize.result.serverInfo.version).toBe("0.3.1");
    expect(resources.result.resources.map((item: { uri: string }) => item.uri)).toContain("soturail://repo-map");
    expect(repoMap.result.contents[0].text).toContain("Heuristic Repo Map");
    expect(toolNames).toContain("soturail.context.pack");
    expect(toolNames).not.toContain("soturail.run");
  });

  it("exports MCP config and passes smoke without exposing raw shell execution", async () => {
    const root = await tempRoot();
    await ensureWorkspace(root);
    const config = mcpConfig("generic");
    const smoke = await mcpSmoke(root, "0.4.0");
    const tools = config.tools as string[];

    expect(config.command).toBe("soturail");
    expect(config.args).toEqual(["mcp", "serve", "--transport", "stdio"]);
    expect(tools).toContain("soturail.context.pack");
    expect(tools).not.toContain("soturail.run");
    expect(smoke.ok).toBe(true);
    expect(smoke.output).toContain("arbitrary_shell_tool_exposed: no");
  });

  it("redacts env, secrets and raw log paths from MCP resources", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, "ROADMAP.md"), "Uses .env and token=sk-testSECRETSECRETSECRET and .soturail/raw/2026/x.log\n");
    const resource = await readMcpResource("soturail://roadmap", root);

    expect(resource.text).not.toContain(".soturail/raw/2026/x.log");
    expect(resource.text).not.toContain("sk-testSECRETSECRETSECRET");
    expect(resource.text).toContain("[raw-log-path-redacted]");
    expect(resource.text).toContain("[env-file-redacted]");
  });
});

describe("workflow rail", () => {
  it("creates, lists, shows and transitions workflow state", async () => {
    const root = await tempRoot();
    const created = await createWorkflow("Fix parser bug", root, "2026-05-21T00:00:00.000Z");
    const listed = renderWorkflowList(await listWorkflows(root));
    const shown = renderWorkflow(await readWorkflow(created.id, root), root);
    const planned = await planWorkflow(created.id, root);
    const started = await startWorkflow(created.id, { dryRun: true, worktree: true }, root);
    const verify = await verifyWorkflow(created.id, root);
    const closed = await closeWorkflow(created.id, root);
    const closedAgain = await closeWorkflow(created.id, root);
    const cleanup = await cleanupClosedWorkflows({ dryRun: true }, root);

    expect(created.state).toBe("draft");
    expect(listed).toContain("Fix parser bug");
    expect(listed).toContain("workflows_count: 1");
    expect(shown).toContain(`path: ${path.normalize(path.join(".soturail", "workflows", created.id))}`);
    expect(shown).toContain(`plan_path: ${path.normalize(path.join(".soturail", "workflows", created.id, "plan.md"))}`);
    expect(shown).toContain(`tasks_path: ${path.normalize(path.join(".soturail", "workflows", created.id, "tasks.md"))}`);
    expect(shown).toContain(`verification_path: ${path.normalize(path.join(".soturail", "workflows", created.id, "verification.md"))}`);
    expect(planned.state).toBe("planned");
    expect(started).toContain("Dry-run only");
    expect(started).toContain("would_update_state");
    expect(verify).toContain("No commands were run.");
    expect(closed.state).toBe("closed");
    expect(closedAgain.state).toBe("closed");
    expect(cleanup.lines.join("\n")).toContain("Would remove");
    expect((await readWorkflow(created.id, root)).state).toBe("closed");
  });

  it("gives helpful workflow errors for missing ids", async () => {
    const root = await tempRoot();
    const created = await createWorkflow("Known workflow", root, "2026-05-21T00:00:00.000Z");

    await expect(readWorkflow("missing-workflow", root)).rejects.toThrow(`Valid workflow ids: ${created.id}`);
  });
});

describe("memory approval workflow", () => {
  it("proposes, approves, rejects and lists local memory", async () => {
    const root = await tempRoot();
    const pending = await proposeMemory("Remember this for v0.3 tests.", {}, root);
    const approved = await approveMemory(pending.id, root);
    const rejected = await proposeMemory("Reject this memory.", {}, root);
    const rejectOutput = await rejectMemory(rejected.id, root);
    const approvedList = await listMemory("approved", root);
    const pendingList = await listMemory("pending", root);

    expect(approved.status).toBe("approved");
    expect(rejectOutput).toContain(rejected.id);
    expect(approvedList).toContain(pending.id);
    expect(pendingList).not.toContain(rejected.id);
  });
});

describe("native explicit mode", () => {
  it("fails clearly when native engine is requested but unavailable", async () => {
    const root = await tempRoot();
    const oldPath = process.env.PATH;
    process.env.PATH = "";
    try {
      await expect(
        executeRunCommand([`"${process.execPath}" -e "console.log('native')"`], {
          engine: "native",
          terminalStdout: drainedPassThrough(),
          terminalStderr: drainedPassThrough()
        }, root)
      ).rejects.toThrow(/Native engine requested/);
    } finally {
      process.env.PATH = oldPath;
    }
  });
});

describe("clean-folder installed workflow", () => {
  it("runs the v0.3 happy path without dirtying the repository", async () => {
    const root = await tempRoot();
    await writeFile(path.join(root, "package.json"), JSON.stringify({ name: "clean-folder", version: "0.0.0" }, null, 2));
    await writeFile(path.join(root, "README.md"), "# Clean Folder\n\nQuick start\n");
    await writeFile(path.join(root, "src", "app.ts"), "export function hello() { return 'world'; }\n");

    await runInit(root, { withDocs: true });
    const indexOutput = await runIndex(root);
    const pack = await buildContextPack("generic", root);
    const skill = await createSkill("demo-skill", root);
    const listOutput = renderSkillList([skill], root);
    const validation = await validateSkills(root);
    const exported = await exportSkills("claude", root);
    const doctor = await mcpDoctor("0.3.1");
    const manifest = await mcpManifest("0.3.1");
    const hookDoctor = await hooksDoctor(root);
    const stats = formatStats(await collectStats(root));

    expect(indexOutput).toContain("Heuristic Repo Map written");
    await expect(fs.access(path.join(root, "docs", "mcp.md"))).resolves.toBeUndefined();
    await expect(fs.access(path.join(root, "docs", "first-real-workflow.md"))).resolves.toBeUndefined();
    await expect(fs.access(path.join(root, "examples", "mcp", "initialize.json"))).resolves.toBeUndefined();
    await expect(fs.access(pack.path)).resolves.toBeUndefined();
    await expect(fs.access(path.join(root, ".soturail", "exports", "skills", "claude", "demo-skill.md"))).resolves.toBeUndefined();
    expect(listOutput).toContain("skills_count: 1");
    expect(validation.ok).toBe(true);
    expect(exported).toContain("demo-skill.md");
    expect(doctor).toContain("arbitrary_shell_execution: disabled");
    expect(manifest.resources.length).toBeGreaterThan(0);
    expect(manifest.tools.map((tool) => tool.name)).toContain("soturail.context.pack");
    expect(hookDoctor).toContain("Next steps:");
    expect(stats).toContain("command_count:");
  });
});
