import type { Command } from "commander";
import { ensureWorkspace, loadConfig } from "../core/config.js";
import { MetricsStore } from "../core/metrics-store.js";
import { redactSource } from "../core/report-redaction.js";
import { isResponseMode, type ResponseMode } from "../core/response-policy.js";
import { reduceAgentResponse } from "../compressors/agent-response-reducer.js";
import { compareFormats, renderFormatCompare } from "../core/format-compare.js";
import { toJsonTable } from "../core/json-table.js";
import { readProjectFile } from "../core/workspace-guard.js";

export interface FormatOptions {
  mode?: string;
}

export async function formatFile(file: string, options: FormatOptions = {}, root = process.cwd()): Promise<string> {
  await ensureWorkspace(root);
  const config = await loadConfig(root);
  const modeCandidate = options.mode ?? config.response_compression.default_mode;
  if (!isResponseMode(modeCandidate)) {
    throw new Error(`Unknown response compression mode "${modeCandidate}".`);
  }
  const input = redactSource((await readProjectFile(file, root)).content.toString("utf8"), file).text;
  const result = reduceAgentResponse(input, modeCandidate as ResponseMode);
  await new MetricsStore(root).append({
    type: "response_format",
    details: {
      file,
      mode: result.mode,
      raw_tokens: result.raw_tokens,
      compressed_tokens: result.compressed_tokens,
      reduction_percent: result.reduction_percent,
      preserved_commands_count: result.preserved_commands_count,
      preserved_paths_count: result.preserved_paths_count,
      preserved_code_blocks_count: result.preserved_code_blocks_count,
      preserved_security_warnings_count: result.preserved_security_warnings_count
    }
  });
  return [
    `SotuRail format mode: ${result.mode}`,
    `Estimated tokens: ${result.raw_tokens} -> ${result.compressed_tokens} (${result.reduction_percent}% reduction)`,
    "",
    result.output
  ].join("\n");
}

export function registerFormatCommand(program: Command): void {
  const format = program
    .command("format")
    .description("Compress verbose AI or documentation output into task-oriented modes.")
    .argument("[input-file]", "Input text file")
    .option("--mode <mode>", "normal, concise, ultra, review, commit, debug, or docs", "normal");

  format
    .command("compare")
    .description("Compare local format size/safety hints for a file.")
    .argument("<input-file>", "Input file")
    .action(async (file: string) => {
      process.stdout.write(renderFormatCompare(await compareFormats(file)));
    });

  format
    .command("table")
    .description("Print a JSON list of records as a table: field names once, then one line per record. Nothing is lost.")
    .argument("<input-file>", "JSON file")
    .option("--key <name>", "Use the list in this field of the JSON object")
    .action(async (file: string, options: { key?: string }) => {
      const table = toJsonTable(redactSource((await readProjectFile(file)).content.toString("utf8"), file).text, options.key);
      process.stdout.write(table.text);
      process.stderr.write(`${table.rows} records, estimated tokens: ${table.tokens.input} as they were, ${table.tokens.minified} as JSON without spaces, ${table.tokens.table} as a table\n`);
    });

  format.action(async (file: string | undefined, options: FormatOptions) => {
    if (!file) throw new Error("Missing input file. Example: soturail format README.md --mode concise");
    process.stdout.write(await formatFile(file, options));
  });
}
