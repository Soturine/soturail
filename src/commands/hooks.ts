import { promises as fs } from "node:fs";
import { getHostAdapter } from "../core/host-adapters.js";
import path from "node:path";
import type { Command } from "commander";
import { ensureWorkspace, getWorkspacePaths, writeJson } from "../core/config.js";
import { MetricsStore } from "../core/metrics-store.js";

export type HookHost = "claude" | "codex" | "gemini" | "cursor" | "antigravity";
const hosts: HookHost[] = ["claude", "codex", "gemini", "cursor", "antigravity"];

export interface HookInstallOptions {
  dryRun?: boolean;
  agent?: string;
  mode?: "safe-hooks" | "mcp" | "prompt-only";
}

interface HookTarget {
  host: HookHost;
  file: string;
  mode: "prompt-only" | "adapter-template";
  content: string;
}

const CLAUDE_SCRIPT = ".claude/hooks/soturail.cjs";
/** Scripts written before 1.8. They stopped working in "type": "module" projects and are replaced on install. */
const LEGACY_CLAUDE_SCRIPTS = [".claude/hooks/soturail-pre-tool-use.js", ".claude/hooks/soturail-post-tool-use.js"];
const BLOCK_MARKER = "<!-- soturail-hooks -->";

function readClaudeHookScript(): Promise<string> {
  return fs.readFile(new URL("../../hooks/claude.cjs", import.meta.url), "utf8");
}

function rules(host: HookHost): string {
  return `# SotuRail prompt-only rules for ${host}

- Use soturail index before large repository changes.
- Use soturail read <file> --query "goal" instead of reading giant files directly.
- Use soturail run for tests, builds and logs so raw output is recoverable.
- Use soturail expand <raw_id> only when the compressed summary lacks needed information.
- Never use soturail run for git push.
`;
}

function targetFor(host: HookHost): HookTarget {
  switch (host) {
    case "claude":
      return { host, file: "CLAUDE.md", mode: "adapter-template", content: `${rules(host)}\n## Pre-tool adapter template\n\nWhen supported by host hooks, route shell commands through: soturail run <command...>\n` };
    case "codex":
      return { host, file: "AGENTS.md", mode: "prompt-only", content: rules(host) };
    case "gemini":
      return { host, file: "GEMINI.md", mode: "prompt-only", content: rules(host) };
    case "cursor":
      return { host, file: ".cursor/rules/soturail.mdc", mode: "prompt-only", content: rules(host) };
    case "antigravity":
      return { host, file: ".soturail/exports/hooks/antigravity-prompt-only.md", mode: "prompt-only", content: rules(host) };
  }
}

function parseHost(value: string): HookHost | "all" {
  if (value === "all") {
    return "all";
  }
  if (hosts.includes(value as HookHost)) {
    return value as HookHost;
  }
  throw new Error(`Unknown hook host "${value}".`);
}

async function installTarget(target: HookTarget, root: string, dryRun: boolean): Promise<string[]> {
  const absolute = path.resolve(root, target.file);
  const actions = [`${dryRun ? "Would update" : "Update"} ${target.file} (${target.mode})`];
  try {
    await fs.access(absolute);
    actions.push(`${dryRun ? "Would create" : "Create"} backup ${target.file}.soturail.bak`);
    if (!dryRun) {
      await fs.copyFile(absolute, `${absolute}.soturail.bak`);
      const existing = await fs.readFile(absolute, "utf8");
      const next = existing.includes(BLOCK_MARKER) ? existing : `${existing.trimEnd()}\n\n${BLOCK_MARKER}\n${target.content}`;
      await fs.writeFile(absolute, `${next.trimEnd()}\n`, "utf8");
    }
  } catch {
    actions.push(`${dryRun ? "Would create" : "Create"} ${target.file}`);
    if (!dryRun) {
      await fs.mkdir(path.dirname(absolute), { recursive: true });
      await fs.writeFile(absolute, `${BLOCK_MARKER}\n${target.content}`, "utf8");
    }
  }
  return actions;
}

/** The first backup is the user's original. A later install must not replace it with a file SotuRail already changed. */
async function writeWithBackup(filePath: string, content: string, root: string, dryRun: boolean): Promise<string[]> {
  const relative = path.relative(root, filePath).replace(/\\/g, "/");
  const existing = await readOptional(filePath);
  if (existing === content) return [`Unchanged ${relative}`];
  const backup = `${filePath}.soturail.bak`;
  const needsBackup = existing !== null && await readOptional(backup) === null;
  if (!dryRun) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    if (needsBackup) await fs.copyFile(filePath, backup);
    await fs.writeFile(filePath, content, "utf8");
  }
  return [
    `${dryRun ? "Would write" : "Write"} ${relative}`,
    ...(needsBackup ? [`${dryRun ? "Would create" : "Create"} backup ${relative}.soturail.bak`] : [])
  ];
}

async function installClaude(root: string, dryRun: boolean): Promise<string[]> {
  const settingsPath = path.resolve(root, ".claude", "settings.json");
  const settings = withoutSoturailHooks(await readClaudeSettings(settingsPath));
  const hooks = settings.hooks as Record<string, unknown[]>;
  const add = (event: string, mode: string, matcher?: string): void => {
    hooks[event] = [...(hooks[event] ?? []), {
      ...(matcher ? { matcher } : {}),
      hooks: [{ type: "command", command: `node "\${CLAUDE_PROJECT_DIR}/${CLAUDE_SCRIPT}" ${mode}`, timeout: 10 }]
    }];
  };
  add("PreToolUse", "pre", "Bash|PowerShell");
  for (const event of ["PostToolUse", "PostToolUseFailure"]) add(event, "post", "Bash|PowerShell|Edit|Write|NotebookEdit");
  add("Stop", "stop");
  return [
    ...(await writeWithBackup(path.resolve(root, CLAUDE_SCRIPT), await readClaudeHookScript(), root, dryRun)),
    ...(await writeWithBackup(settingsPath, `${JSON.stringify(settings, null, 2)}\n`, root, dryRun)),
    ...(await removeFiles(LEGACY_CLAUDE_SCRIPTS, root, dryRun)),
    "Review .claude/settings.json and .claude/hooks/soturail.cjs before relying on them."
  ];
}

/** A settings file that cannot be parsed holds rules we cannot see. Rewriting it would drop them. */
async function readClaudeSettings(settingsPath: string): Promise<Record<string, unknown>> {
  const text = await readOptional(settingsPath);
  if (text === null || !text.trim()) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
  if (!isRecord(parsed) || (parsed.hooks !== undefined && !isRecord(parsed.hooks))) {
    throw new Error(".claude/settings.json is not a valid settings object. Nothing was changed; fix the file and run the command again.");
  }
  return parsed;
}

function withoutSoturailHooks(settings: Record<string, unknown>): Record<string, unknown> {
  const { soturail: _legacyNote, ...rest } = settings;
  const hooks: Record<string, unknown> = {};
  for (const [event, groups] of Object.entries(isRecord(settings.hooks) ? settings.hooks : {})) {
    if (!Array.isArray(groups)) {
      hooks[event] = groups;
      continue;
    }
    const kept = groups.flatMap((group: unknown) => {
      if (!isRecord(group) || !Array.isArray(group.hooks)) return [group];
      const handlers = group.hooks.filter((handler: unknown) => !(isRecord(handler) && /\.claude\/hooks\/soturail[\w-]*\.c?js/.test(String(handler.command))));
      if (handlers.length === group.hooks.length) return [group];
      return handlers.length ? [{ ...group, hooks: handlers }] : [];
    });
    if (kept.length) hooks[event] = kept;
  }
  return { ...rest, hooks };
}

async function uninstallClaude(root: string, dryRun: boolean): Promise<string[]> {
  const settingsPath = path.resolve(root, ".claude", "settings.json");
  const lines: string[] = [];
  if (await readOptional(settingsPath) !== null) {
    const current = await readClaudeSettings(settingsPath);
    const next = withoutSoturailHooks(current);
    if (Object.keys(next.hooks as object).length === 0) delete next.hooks;
    if (JSON.stringify(next) !== JSON.stringify(current)) {
      if (!dryRun) await fs.writeFile(settingsPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
      lines.push(`${dryRun ? "Would remove" : "Removed"} SotuRail hooks from .claude/settings.json`);
    }
  }
  return [...lines, ...(await removeFiles([CLAUDE_SCRIPT, ...LEGACY_CLAUDE_SCRIPTS], root, dryRun))];
}

/** Removes only files that identify themselves as ours. */
async function removeFiles(files: string[], root: string, dryRun: boolean): Promise<string[]> {
  const lines: string[] = [];
  for (const file of files) {
    const absolute = path.resolve(root, file);
    if (!(await readOptional(absolute))?.includes("SotuRail")) continue;
    if (!dryRun) await fs.rm(absolute);
    lines.push(`${dryRun ? "Would remove" : "Removed"} ${file}`);
  }
  return lines;
}

async function readOptional(filePath: string): Promise<string | null> {
  try {
    return await fs.readFile(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export async function listHooks(): Promise<string> {
  return `${hosts
    .map((host) => {
      const target = targetFor(host);
      return `${host}: ${target.mode}, target ${target.file}`;
    })
    .join("\n")}\n`;
}

export async function hooksDoctor(root = process.cwd()): Promise<string> {
  const paths = getWorkspacePaths(root);
  const registryExists = await fs.access(paths.hooksHosts).then(() => true).catch(() => false);
  return [
    "SotuRail hooks doctor",
    `supported_hosts: ${hosts.join(", ")}`,
    `registry: ${registryExists ? ".soturail/hooks/hosts.json exists" : "not installed yet"}`,
    "safe_modes:",
    "- claude: safe-hooks, mcp",
    "- codex: prompt-only",
    "- gemini: prompt-only",
    "- cursor: prompt-only",
    "- antigravity: prompt-only",
    "",
    "Next steps:",
    "- soturail hooks list",
    "- soturail hooks install --agent claude --mode safe-hooks --dry-run",
    "- soturail hooks install --agent codex --mode prompt-only --dry-run",
    "- soturail hooks install --agent antigravity --mode prompt-only --dry-run",
    "- soturail hooks export --agent claude",
    "- Review generated hooks before enabling.",
    "",
    "host APIs vary; prompt-only fallback is always available"
  ].join("\n") + "\n";
}

export async function installHooks(hostValue: string, options: HookInstallOptions = {}, root = process.cwd()): Promise<string> {
  await ensureWorkspace(root);
  const parsed = parseHost(hostValue);
  const selected = parsed === "all" ? hosts : [parsed];
  const dryRun = options.dryRun === true;
  const mode = options.mode ?? (getHostAdapter(hostValue).hooks ? "safe-hooks" : "prompt-only");
  const lines = [`SotuRail hooks install ${hostValue} --mode ${mode}${dryRun ? " --dry-run" : ""}`];
  const installed: Record<string, unknown>[] = [];
  for (const host of selected) {
    if (getHostAdapter(host).hooks === "claude-code-settings" && mode !== "prompt-only") {
      lines.push(...(await installClaude(root, dryRun)));
      installed.push({ host, target: ".claude/settings.json", mode, installed_at: new Date().toISOString() });
      if (mode === "mcp") {
        lines.push("Claude MCP mode: add soturail mcp serve --transport stdio in the host's reviewed MCP server configuration.");
      }
    } else {
      const target = targetFor(host);
      lines.push(...(await installTarget(target, root, dryRun)));
      installed.push({ host, target: target.file, mode: "prompt-only", installed_at: new Date().toISOString() });
    }
  }
  if (!dryRun) {
    const paths = getWorkspacePaths(root);
    await writeJson(paths.hooksHosts, { hosts: installed });
    await new MetricsStore(root).append({ type: "hook_install", details: { host: hostValue, count: installed.length } });
  }
  return `${lines.join("\n")}\n`;
}

export async function uninstallHooks(hostValue: string, root = process.cwd(), options: { dryRun?: boolean } = {}): Promise<string> {
  const parsed = parseHost(hostValue);
  const selected = parsed === "all" ? hosts : [parsed];
  const lines = [`SotuRail hooks uninstall ${hostValue}${options.dryRun ? " --dry-run" : ""}`];
  const dryRun = options.dryRun === true;
  for (const host of selected) {
    const removed = getHostAdapter(host).hooks === "claude-code-settings" ? await uninstallClaude(root, dryRun) : [];
    const target = targetFor(host);
    const absolute = path.resolve(root, target.file);
    const existing = await readOptional(absolute);
    // Take out exactly the block that was added. Restoring the backup would undo later edits by the user.
    const block = `${BLOCK_MARKER}\n${target.content.trimEnd()}`;
    const text = existing?.replace(/\r\n/g, "\n");
    if (text?.includes(block)) {
      const rest = text.replace(block, "").trimEnd();
      if (!dryRun) await (rest ? fs.writeFile(absolute, `${rest}\n`, "utf8") : fs.rm(absolute));
      removed.push(`${dryRun ? "Would remove" : "Removed"} the SotuRail block from ${target.file}`);
    } else if (text?.includes(BLOCK_MARKER)) {
      removed.push(`The SotuRail block in ${target.file} was edited; remove it by hand`);
    }
    lines.push(...(removed.length ? removed : [`Nothing installed for ${host}`]));
  }
  return `${lines.join("\n")}\n`;
}

export async function promptOnly(hostValue: string): Promise<string> {
  const parsed = parseHost(hostValue);
  const selected = parsed === "all" ? hosts : [parsed];
  return selected.map((host) => targetFor(host).content).join("\n---\n") + "\n";
}

export async function exportHook(hostValue: string, root = process.cwd()): Promise<string> {
  await ensureWorkspace(root);
  const parsed = parseHost(hostValue);
  const selected = parsed === "all" ? hosts : [parsed];
  const paths = getWorkspacePaths(root);
  await fs.mkdir(paths.hookExportsDir, { recursive: true });
  const claudeScript = await readClaudeHookScript();
  const written: string[] = [];
  for (const host of selected) {
    const content = getHostAdapter(host).hooks === "claude-code-settings"
      ? `# SotuRail Claude Hook Export\n\nReview before enabling.\n\n## Prompt Rules\n\n${rules(host)}\n## Hook script\n\n\`\`\`js\n${claudeScript}\n\`\`\`\n`
      : `# SotuRail ${host} Prompt-Only Export\n\n${rules(host)}\n`;
    const filePath = path.join(paths.hookExportsDir, `${host}.md`);
    await fs.writeFile(filePath, content, "utf8");
    written.push(path.normalize(path.relative(root, filePath)).replace(/\\/g, "/"));
  }
  return `Hook export written:\n${written.join("\n")}\n`;
}

export function registerHooksCommand(program: Command): void {
  const hooks = program.command("hooks").description("Install or inspect agent hook and prompt-only integrations.");
  hooks.command("list").description("List supported hook hosts.").action(async () => {
    process.stdout.write(await listHooks());
  });
  hooks.command("doctor").description("Check hook registry state.").action(async () => {
    process.stdout.write(await hooksDoctor());
  });
  hooks.command("install").description("Install hook rules for a host.").argument("[host]", "claude, codex, gemini, cursor, antigravity, or all").option("--agent <agent>", "Agent host").option("--mode <mode>", "safe-hooks, mcp, or prompt-only").option("--dry-run", "Print changes without writing").action(async (host: string | undefined, options: HookInstallOptions) => {
    process.stdout.write(await installHooks(host ?? options.agent ?? "all", options));
  });
  hooks.command("uninstall").description("Remove what SotuRail installed and keep everything else.").argument("[host]", "claude, codex, gemini, cursor, antigravity, or all").option("--agent <agent>", "Agent host").option("--dry-run", "Print rollback without writing").action(async (host: string | undefined, options: { agent?: string; dryRun?: boolean }) => {
    process.stdout.write(await uninstallHooks(host ?? options.agent ?? "all", process.cwd(), options.dryRun === undefined ? {} : { dryRun: options.dryRun }));
  });
  hooks.command("prompt-only").description("Print prompt-only fallback rules.").argument("<host>", "claude, codex, gemini, cursor, antigravity, or all").action(async (host: string) => {
    process.stdout.write(await promptOnly(host));
  });
  hooks.command("export").description("Export hook or prompt-only guidance for review.").option("--agent <agent>", "claude, codex, gemini, cursor, antigravity, or all", "all").action(async (options: { agent: string }) => {
    process.stdout.write(await exportHook(options.agent));
  });
}
