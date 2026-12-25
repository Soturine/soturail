#!/usr/bin/env node
import { realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { COMMANDS } from "./commands/registry.js";
import { REMOVED_COMMANDS } from "./commands/removed.js";
import { SOTURAIL_VERSION } from "./core/version.js";

/** Builds the CLI. With `only`, just that command is loaded; an unknown name loads all, for the help and the suggestions. */
export async function buildProgram(only?: string): Promise<Command> {
  const program = new Command();
  program.enablePositionalOptions();
  program
    .name("soturail")
    .description("Local-first agent-native engineering control plane for AI-assisted software development.")
    .version(SOTURAIL_VERSION)
    .showHelpAfterError();

  const names = only !== undefined && Object.hasOwn(COMMANDS, only) ? [only] : Object.keys(COMMANDS);
  // Loaded together, registered in order.
  for (const register of await Promise.all(names.map((name) => COMMANDS[name]!()))) register(program);

  return program;
}

function canonicalEntrypointPath(inputPath: string): string {
  const resolved = path.resolve(inputPath);
  try {
    return path.normalize(realpathSync.native(resolved));
  } catch {
    try {
      return path.normalize(realpathSync(resolved));
    } catch {
      return path.normalize(resolved);
    }
  }
}

export function isCliEntrypoint(invokedPath: string | undefined, currentFile: string): boolean {
  if (!invokedPath) return false;
  const invoked = canonicalEntrypointPath(invokedPath);
  const current = canonicalEntrypointPath(currentFile);
  return process.platform === "win32" ? invoked.toLowerCase() === current.toLowerCase() : invoked === current;
}

/** Runs one command line. */
export async function main(argv: string[]): Promise<void> {
  if (argv.length === 3 && (argv[2] === "--version" || argv[2] === "-V")) {
    process.stdout.write(`${SOTURAIL_VERSION}\n`);
    return;
  }
  const name = argv[2] ?? "";
  if (Object.hasOwn(REMOVED_COMMANDS, name)) throw new Error(`"soturail ${name}" was removed in 2.0. ${REMOVED_COMMANDS[name]}`);
  await (await buildProgram(argv[2])).parseAsync(argv);
}

const currentFile = fileURLToPath(import.meta.url);
if (isCliEntrypoint(process.argv[1], currentFile)) {
  main(process.argv).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`SotuRail error: ${message}\n`);
    process.exitCode = 1;
  });
}
