import { existsSync } from "node:fs";
import path from "node:path";

/**
 * How to start a command without a shell. On Windows npm is a batch file, which only cmd.exe can run, and
 * cmd.exe interprets characters such as & in arguments and paths. Its JavaScript entry point needs no shell.
 */
export function resolveSpawn(command: string, args: string[]): { command: string; args: string[] } {
  if (process.platform !== "win32") return { command, args };
  if (command === "npm" || command === "npx") {
    const cli = npmCliPath(command);
    if (cli) return { command: process.execPath, args: [cli, ...args] };
  }
  if (command === "node") return { command: process.execPath, args };
  return { command: resolveWindowsCommand(command), args };
}

function npmCliPath(command: "npm" | "npx"): string | undefined {
  const npmExecPath = process.env.npm_execpath;
  const candidates: string[] = [];
  if (npmExecPath) {
    const dir = path.dirname(npmExecPath);
    candidates.push(path.resolve(dir, command === "npm" ? "npm-cli.js" : "npx-cli.js"));
  }
  const nodeDir = path.dirname(process.execPath);
  candidates.push(path.resolve(nodeDir, "node_modules", "npm", "bin", command === "npm" ? "npm-cli.js" : "npx-cli.js"));
  return candidates.find((candidate) => existsSync(candidate));
}

function resolveWindowsCommand(command: string): string {
  if (path.isAbsolute(command) && existsSync(command)) return command;
  const extensions = path.extname(command) ? [""] : [".exe", ".cmd", ".bat", ""];
  const entries = (process.env.PATH ?? "").split(path.delimiter).filter(Boolean);
  for (const entry of entries) {
    for (const extension of extensions) {
      const candidate = path.resolve(entry, `${command}${extension}`);
      if (existsSync(candidate)) return candidate;
    }
  }
  return command;
}
