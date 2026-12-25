import { Writable } from "node:stream";
import { promises as fs } from "node:fs";
import type { Command } from "commander";
import { applyBlockDedupe, type SimilarDedupeMode } from "../core/block-dedupe.js";
import { DedupeStore, sha256Text } from "../core/dedupe-store.js";
import { ensureWorkspace, loadConfig } from "../core/config.js";
import { MetricsStore } from "../core/metrics-store.js";
import { NativeRunnerAdapter, type RunnerOptions } from "../core/native-runner-adapter.js";
import { RawStore, type RawRunRecord } from "../core/raw-store.js";
import { validateCommand } from "../core/safety-policy.js";
import { estimateTokens } from "../core/token-estimator.js";
import { detectNativeEngine, runWithNative, type ReducerEngine } from "../core/native-engine.js";
import { compressOutputWithEngine } from "../compressors/index.js";
import { createWorkspaceFingerprint } from "../core/workspace-fingerprint.js";
import { redactText } from "../core/report-redaction.js";

export interface RunCliOptions {
  interactive?: boolean;
  /**
   * Agent mode: do not mirror output live. Print the reduced summary when it is smaller than the
   * output, otherwise the (redacted) output once, followed by a one-line raw_id trailer.
   */
  summaryOnly?: boolean;
  unsafeConfirm?: string;
  native?: boolean;
  engine?: ReducerEngine;
  similarDedupe?: SimilarDedupeMode;
}

export interface RunExecutionOptions extends RunCliOptions {
  terminalStdout?: Writable;
  terminalStderr?: Writable;
}

export interface RunExecutionResult {
  rawId: string;
  exitCode: number;
  summary: string;
  record: RawRunRecord;
}

const WORKSPACE_MOVED = "[soturail] The workspace changed while this command ran, so it is not evidence for the current state. Run it again.";

function commandFromParts(parts: string[]): string {
  if (parts.length === 1) {
    return parts[0]?.trim() ?? "";
  }
  return parts.map(shellQuoteIfNeeded).join(" ").trim();
}

/** An operator given as its own argument is meant for the shell: run npm test "&&" npm run build. */
const SHELL_OPERATOR = /^(?:&&|\|\||[|;&<]|\d?>>?(?:&\d)?)$/;

/**
 * An argument must reach the program as it was given. Without quotes, "a&b" becomes two commands and "f(x)" a
 * syntax error. Wildcards stay unquoted, as before, so that the shell can expand them.
 */
function shellQuoteIfNeeded(part: string): string {
  if (part && (SHELL_OPERATOR.test(part) || !/[\s"'`$&|;<>()^\\]/.test(part) || /^(["'])(?:(?!\1).)*\1$/s.test(part))) return part;
  if (process.platform !== "win32") return `"${part.replace(/(["\\$`])/g, "\\$1")}"`;
  if (part && !/[\s"&|<>()^]/.test(part)) return part;
  const quoted = `"${escapeForWindowsArgv(part)}"`;
  // cmd.exe does not know \", so after one it would read an operator, or the next argument, as its own. A caret makes each one literal.
  const quotes = part.split('"').length - 1;
  return quotes % 2 === 1 || (quotes > 0 && /[&|<>()^]/.test(part)) ? quoted.replace(/["&|<>()^]/g, "^$&") : quoted;
}

/** Backslashes count only before a quote, or before the closing one that the caller adds: there, each is doubled. */
function escapeForWindowsArgv(part: string): string {
  let escaped = "";
  let backslashes = 0;
  for (const char of part) {
    if (char === '"') escaped += `${"\\".repeat(backslashes)}\\"`;
    else escaped += char;
    backslashes = char === "\\" ? backslashes + 1 : 0;
  }
  return escaped + "\\".repeat(backslashes);
}

function normalizeEngine(value: ReducerEngine | undefined): ReducerEngine {
  if (value === undefined) {
    return "auto";
  }
  if (["auto", "ts", "native"].includes(value)) {
    return value;
  }
  throw new Error(`Unknown reducer engine "${value}". Use auto, ts, or native.`);
}

export async function executeRunCommand(
  commandParts: string[],
  options: RunExecutionOptions = {},
  root = process.cwd()
): Promise<RunExecutionResult> {
  await ensureWorkspace(root);
  const config = await loadConfig(root);
  const command = commandFromParts(commandParts);
  if (command.length === 0) {
    throw new Error("No command provided. Example: soturail run npm test");
  }

  const validation = validateCommand(command, options.unsafeConfirm);
  if (!validation.ok) {
    throw new Error(validation.reason ?? "Command blocked by SotuRail safety policy.");
  }

  if (validation.bypassed) {
    options.terminalStderr?.write(
      `SotuRail safety bypass accepted for ${validation.matchedPattern ?? "dangerous command"}.\n`
    );
  }

  if (options.interactive) {
    options.terminalStderr?.write(
      "Interactive mode: stdin is forwarded when possible; compression may be partial for watch/TTY sessions.\n"
    );
  }

  const requestedEngine = options.native ? "native" : normalizeEngine(options.engine);
  const nativeInfo = requestedEngine === "ts" ? { available: false } : await detectNativeEngine(root);
  if (requestedEngine === "native" && !nativeInfo.available) {
    throw new Error("Native engine requested but soturail-native was not found. Run npm run build:native or use --engine ts.");
  }
  const rawStore = new RawStore(root);
  const metrics = new MetricsStore(root);
  const dedupe = new DedupeStore(root);
  const log = await rawStore.createLog(command);
  const before = await createWorkspaceFingerprint(root);

  // The tee mirrors output for humans; in summary-only mode it would duplicate what the agent reads.
  const runnerOptions = options.summaryOnly ? { ...options, terminalStdout: discard(), terminalStderr: discard() } : options;
  const result = nativeInfo.available
    ? await runNativePath(commandParts, log, runnerOptions, root)
    : await runTypeScriptPath(command, log.stream, runnerOptions, root);
  const outputHash = sha256Text(result.rawText);
  // A reference to an earlier run tells an agent nothing unless it still has that run in context.
  const previous = options.summaryOnly ? undefined : await dedupe.findReusable(outputHash, result.exitCode);
  const similarMode = options.similarDedupe ?? config.dedupe.similar_dedupe;
  const blockDedupe = !previous && !options.summaryOnly && config.dedupe.enabled
    ? await applyBlockDedupe(result.rawText, dedupe, {
        rawId: log.rawId,
        blockMinLines: config.dedupe.blockMinLines,
        recentWindow: config.dedupe.recentWindow,
        preserveErrorBlocks: config.dedupe.preserveErrorBlocks,
        similarMode
      })
    : null;
  // Before anything is cut: a rule needs the name, prefix or marker that comes before the secret.
  const masked = redactText(blockDedupe?.output ?? result.rawText);
  const compression = previous
    ? {
        compressor: "dedupe",
        summary: `Output identical to previous raw_id ${previous.raw_id}; use soturail expand ${previous.raw_id} for full output.\nCurrent raw log is still preserved as ${log.rawId}.\n`,
        compressed_tokens_estimated: estimateTokens(`Output identical to previous raw_id ${previous.raw_id}.`),
        engine: "ts" as const
      }
    : await compressOutputWithEngine(command, masked.text, log.rawId, nativeInfo.available ? requestedEngine : "ts", root);
  // Again, because the summary can also quote stored text. It is what reaches the agent's context; the raw log stays local.
  compression.summary = redactText(compression.summary).text;
  const fingerprint = await createWorkspaceFingerprint(root);
  const workspaceMoved = before.fingerprint !== fingerprint.fingerprint;
  const probableSecrets = (blockDedupe ? redactText(result.rawText) : masked).redactions.length > 0;
  const expiresAt = new Date(new Date(log.createdAt).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const record: RawRunRecord = {
    raw_id: log.rawId,
    path: log.relativePath,
    command,
    exit_code: result.exitCode,
    created_at: log.createdAt,
    compressor: compression.compressor,
    raw_tokens_estimated: estimateTokens(result.rawText),
    compressed_tokens_estimated: compression.compressed_tokens_estimated,
    sensitivity: probableSecrets ? "sensitive" : "normal",
    redaction_version: "soturail-redaction.v1",
    contains_probable_secrets: probableSecrets,
    workspace_fingerprint: fingerprint.fingerprint,
    ...(workspaceMoved ? { workspace_changed_during_run: true } : {}),
    retention_policy: "local-30d-review-before-purge",
    expires_at: expiresAt
  };
  const metadataTokens = estimateTokens([
    "SotuRail run complete.",
    `Exit code: ${result.exitCode}`,
    `Compressor: ${compression.compressor}`,
    `raw_id: ${log.rawId}`,
    `Recovery: soturail expand ${log.rawId}`,
    `Command: ${command}`
  ].join("\n"));
  const netTokens = record.compressed_tokens_estimated + metadataTokens;
  await rawStore.appendRunRecord(record);
  if (blockDedupe) {
    await dedupe.appendBlocks([
      ...blockDedupe.newBlocks.map((block) => ({ kind: "block" as const, ...block })),
      ...blockDedupe.reusedBlocks.map((hit) => ({ kind: "block_hit" as const, ...hit }))
    ]);
  }
  await dedupe.append({
    output_sha256: outputHash,
    raw_id: log.rawId,
    command,
    exit_code: result.exitCode,
    raw_path: log.relativePath,
    created_at: log.createdAt
  });
  if (previous) {
    await metrics.append({
      type: "dedupe_hit",
      raw_id: log.rawId,
    details: { previous_raw_id: previous.raw_id, output_sha256: outputHash }
    });
  }
  if (blockDedupe && blockDedupe.reusedBlocks.length > 0) {
    await metrics.append({
      type: "dedupe_hit",
      raw_id: log.rawId,
      details: {
        mode: "block",
        reused_blocks: blockDedupe.reusedBlocks.length,
        estimated_tokens_saved: blockDedupe.tokensSaved
      }
    });
  }
  await metrics.append({
    type: "command_run",
    raw_id: log.rawId,
    command,
    exit_code: result.exitCode,
    raw_tokens_estimated: record.raw_tokens_estimated,
    compressed_tokens_estimated: record.compressed_tokens_estimated,
    estimated_raw_tokens: record.raw_tokens_estimated,
    estimated_reduced_payload_tokens: record.compressed_tokens_estimated,
    estimated_soturail_metadata_tokens: metadataTokens,
    estimated_net_tokens_sent: netTokens,
    summary_overhead_tokens: metadataTokens,
    compression_effective: netTokens <= record.raw_tokens_estimated,
    small_output_warning: netTokens > record.raw_tokens_estimated,
    details: {
      terminal_reducer_estimated_tokens_saved: Math.max(0, record.raw_tokens_estimated - record.compressed_tokens_estimated),
      dedupe_estimated_tokens_saved: blockDedupe?.tokensSaved ?? (previous ? record.raw_tokens_estimated : 0),
      dedupe_blocks_reused: blockDedupe?.reusedBlocks.length ?? 0,
      dedupe_recent_window: config.dedupe.recentWindow,
      similar_dedupe: similarMode
    }
  });

  const effective = netTokens <= record.raw_tokens_estimated;
  if (options.summaryOnly) {
    const trailer = `[soturail] exit ${result.exitCode} · raw_id ${log.rawId} · full output: soturail expand ${log.rawId}`;
    const body = effective ? compression.summary : redactText(result.rawText).text;
    return { rawId: log.rawId, exitCode: result.exitCode, summary: `${body.trimEnd()}\n${workspaceMoved ? `${WORKSPACE_MOVED}\n` : ""}${trailer}\n`, record };
  }

  const summary = [
    "",
    "SotuRail run complete.",
    `Exit code: ${result.exitCode}`,
    `Compressor: ${compression.compressor}`,
    `Engine: ${compression.engine}`,
    `raw_id: ${log.rawId}`,
    `Recovery: soturail expand ${log.rawId}`,
    ...(workspaceMoved ? [WORKSPACE_MOVED] : []),
    ...(blockDedupe && blockDedupe.reusedBlocks.length > 0
      ? [`Dedupe: reused ${blockDedupe.reusedBlocks.length} block(s), estimated_tokens_saved: ${blockDedupe.tokensSaved}`]
      : []),
    ...(!effective
      ? ["Compression was not effective for this small command, but raw recovery paths and audit metadata were preserved."]
      : []),
    "",
    compression.summary
  ].join("\n");

  return {
    rawId: log.rawId,
    exitCode: result.exitCode,
    summary,
    record
  };
}

async function runTypeScriptPath(
  command: string,
  rawLogStream: Writable,
  options: RunExecutionOptions,
  root: string
): Promise<{ exitCode: number; rawText: string }> {
  const adapter = new NativeRunnerAdapter();
  const runnerOptions: RunnerOptions = {
    command,
    cwd: root,
    interactive: options.interactive === true,
    rawLogStream
  };
  if (options.terminalStdout) {
    runnerOptions.terminalStdout = options.terminalStdout;
  }
  if (options.terminalStderr) {
    runnerOptions.terminalStderr = options.terminalStderr;
  }
  return adapter.run(runnerOptions);
}

async function runNativePath(
  commandParts: string[],
  log: Awaited<ReturnType<RawStore["createLog"]>>,
  options: RunExecutionOptions,
  root: string
): Promise<{ exitCode: number; rawText: string }> {
  await closeLogStream(log.stream);
  const summaryJsonPath = `${log.absolutePath}.summary.json`;
  const nativeOptions = {
    commandParts,
    rawLogPath: log.absolutePath,
    summaryJsonPath,
    cwd: root,
    interactive: options.interactive === true
  } as {
    commandParts: string[];
    rawLogPath: string;
    summaryJsonPath: string;
    cwd: string;
    interactive: boolean;
    terminalStdout?: Writable;
    terminalStderr?: Writable;
  };
  if (options.terminalStdout) {
    nativeOptions.terminalStdout = options.terminalStdout;
  }
  if (options.terminalStderr) {
    nativeOptions.terminalStderr = options.terminalStderr;
  }
  const native = await runWithNative(nativeOptions, root);
  if (!native) {
    throw new Error("Native engine was detected but native run failed to start.");
  }
  const rawText = await fs.readFile(log.absolutePath, "utf8");
  return { exitCode: native.exitCode, rawText };
}

function discard(): Writable {
  return new Writable({ write(_chunk, _encoding, callback) { callback(); } });
}

async function closeLogStream(stream: Writable): Promise<void> {
  await new Promise<void>((resolve) => stream.end(resolve));
}

/** Only `run workspace` needs it, and it loads the MCP manifest. */
const runWorkspaces = () => import("../core/run-workspace.js");

export function registerRunCommand(program: Command): void {
  const run = program
    .command("run")
    .description("Run a command through the safe tee-stream runner.")
    .allowUnknownOption(true)
    .allowExcessArguments(true)
    .option("--interactive", "Forward stdin/TTY behavior when possible")
    .option("--summary-only", "Agent mode: no live output; print the reduced summary, or the redacted output once if it is smaller, plus a raw_id trailer")
    .option("--native", "Prefer the optional native reducer engine")
    .option("--engine <engine>", "Reducer engine: auto, ts, or native", "auto")
    .option("--similar-dedupe <mode>", "Experimental similar-output dedupe mode: off or conservative", "off")
    .option("--unsafe-confirm <phrase>", "Exact phrase required to bypass dangerous-command blocking")
    .argument("[command...]", "Command and arguments to execute");

  const workspace = run.command("workspace").description("Manage per-run local workspace evidence.");
  workspace.command("new").description("Create a per-run local workspace.").argument("<title>", "Task title").option("--workflow <id>", "Workflow id").option("--target-agent <agent>", "Target agent", "generic").option("--role <role>", "Role pack name", "executor").action(async (title: string, options: { workflow?: string; targetAgent: string; role: string }) => {
    const result = await (await runWorkspaces()).createRunWorkspace(title, options);
    process.stdout.write(`Run workspace created: ${result.record.runId}\npath: ${result.path}\n`);
  });
  workspace.command("show").description("Show a run workspace.").argument("<run-id>", "Run id").action(async (runId: string) => {
    process.stdout.write(await (await runWorkspaces()).showRunWorkspace(runId));
  });
  workspace.command("clean").description("Preview run workspace cleanup by TTL.").option("--ttl <duration>", "TTL such as 7d", "7d").option("--dry-run", "Preview only", true).action(async (options: { ttl: string; dryRun?: boolean }) => {
    process.stdout.write(await (await runWorkspaces()).cleanRunWorkspaces(options));
  });

  run.action(async (commandParts: string[] = [], options: RunCliOptions) => {
      const runOptions: RunExecutionOptions = {
        terminalStdout: process.stdout,
        terminalStderr: process.stderr
      };
      if (options.interactive !== undefined) {
        runOptions.interactive = options.interactive;
      }
      if (options.summaryOnly !== undefined) {
        runOptions.summaryOnly = options.summaryOnly;
      }
      if (options.unsafeConfirm !== undefined) {
        runOptions.unsafeConfirm = options.unsafeConfirm;
      }
      if (options.native !== undefined) {
        runOptions.native = options.native;
      }
      if (options.engine !== undefined) {
        runOptions.engine = options.engine;
      }
      if (options.similarDedupe !== undefined) {
        runOptions.similarDedupe = options.similarDedupe;
      }
      const result = await executeRunCommand(commandParts, runOptions);
      process.stdout.write(result.summary);
      process.exitCode = result.exitCode;
    });
}
