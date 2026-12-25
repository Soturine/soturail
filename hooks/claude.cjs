#!/usr/bin/env node
// SotuRail hook for Claude Code. Installed by `soturail hooks install claude` as .claude/hooks/soturail.cjs.
// Standalone on purpose: no dependency, no network, and .cjs so it also runs in "type": "module" projects.
//
//   pre   PreToolUse on shell tools: refuses destructive commands.
//   post  PostToolUse / PostToolUseFailure: notes code edits and commands that execute code.
//   stop  Stop: asks once for a check when code changed after the last one. A reminder, not evidence.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

// Where a command can start: the text, a separator, a subshell, a shell keyword, find -exec, or the argument of
// "bash -c". Not after any quote, because grep 'git push' only mentions it. Then what may come before its name:
// variables, wrappers such as env or xargs, and a path or backslash.
const AT = String.raw`(?:^|[;&|({\n\x60]|(?<=\s)(?:!|then|do|else|-exec(?:dir)?|-ok)(?=\s)|\b(?:(?:ba|z|da)?sh|cmd|powershell|pwsh)(?:\.exe)?\s[^;&|\n]{0,80}?(?:-\w*c|\/c|-Command)\s+["']|\beval\s+["'])\s*(?:!\s+)?(?:(?:\w+=(?:"[^"]*"|'[^']*'|[^\s"']*)|sudo|command|builtin|exec|time|nohup|env|nice|timeout(?:\s+-\S+)*\s+\S+|xargs(?:\s+-\S+(?:\s+\d+)?)*)\s+)*\\?(?:"?(?:[\w.:~-]*[\\/])+)?`;
const DESTRUCTIVE = [
  [new RegExp(String.raw`${AT}rm(?:\.exe)?"?\s+(?=(?:[^;&|\n]*\s)?(?:-[a-z]*r|--recursive\b))(?=(?:[^;&|\n]*\s)?(?:-[a-z]*f|--force\b))`, "i"), "recursive forced deletion"],
  [new RegExp(String.raw`${AT.replace("sudo|", "")}sudo\s`, "i"), "sudo"],
  [new RegExp(String.raw`${AT}git(?:\.exe)?"?\s+(?:-\S+(?:\s+(?:"[^"]*"|'[^']*'|[^\s"'-]\S*))?\s+)*push\b`, "i"), "git push"],
  [/\b(?:curl|wget)\b[^|\n]*\|\s*(?:sudo\s+)?(?:[\w./]*\/)?(?:ba|z|da)?sh\b/i, "piping a download into a shell"],
  [new RegExp(String.raw`${AT}dd\s[^\n]*\bif=`, "i"), "raw disk copy"],
  [new RegExp(String.raw`${AT}(?:del|erase|rd|rmdir)\s+(?:\/\w\s+)*\/s\b`, "i"), "recursive deletion"],
  [/\b(?:Remove-Item|ri|del|rd|rm)\b(?=[^;|\n]*\s-r(?:ec\w*)?\b)(?=[^;|\n]*\s-fo(?:rce)?\b)/i, "recursive forced deletion"]
];
const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|pyi?|rb|go|rs|java|kts?|scala|cs|fs|vb|php|swift|c|h|cc|cpp|hpp|mm?|exs?|erl|clj|dart|lua|r|sh|bash|ps1|sql)$/i;
// Any command that executes code or a checker counts; reading, searching and installing do not.
const EXECUTES = /(?:^|[;&|({\n]|\$\()\s*(?:\w+=\S*\s+)*(?:(?:time|env|exec|sudo|timeout\s+\S+)\s+)*(?:node|npm|npx|pnpm|yarn|bunx?|deno|tsx?|tsc|python3?|py|pytest|uv|poetry|tox|nox|mypy|ruff|ruby|rake|rspec|bundle|php|phpunit|composer|go|cargo|javac?|mvnw?|gradlew?|dotnet|swift|make|cmake|ctest|just|bazel|mix|vitest|jest|mocha|eslint|biome|soturail|bash|sh|zsh|pwsh|powershell)(?:\.exe|\.cmd)?(?![\w.-])(?!\s+(?:i|ci|install|add|sync|get|ls|list|view|info|outdated|audit|clean|--version|-v)\b)/i;

const mode = process.argv[2];
let input;
try {
  input = JSON.parse(fs.readFileSync(0, "utf8"));
} catch {
  // Without the command there is nothing to judge. A guard must not read that as safe.
  if (mode === "pre") refuse("the hook input could not be read");
  process.exit(0);
}

if (mode === "pre") {
  const command = String(input.tool_input?.command ?? "");
  const match = DESTRUCTIVE.find(([pattern]) => pattern.test(command));
  if (match) refuse(match[1]);
} else {
  // Losing a reminder is acceptable; breaking the session is not.
  try {
    if (mode === "post") note();
    if (mode === "stop") remind();
  } catch { /* no reminder */ }
}

function refuse(reason) {
  process.stderr.write(`SotuRail blocked this command: ${reason}. Ask the user to run it if it is intended.\n`);
  process.exit(2);
}

function logFile() {
  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd;
  const session = createHash("sha256").update(String(input.session_id)).digest("hex").slice(0, 16);
  return path.join(root, ".soturail", "hooks", "sessions", `${session}.log`);
}

// One appended line per event: parallel tool calls cannot lose each other's notes.
function append(kind, value) {
  const file = logFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify([kind, value])}\n`);
}

function note() {
  const tool = input.tool_input ?? {};
  const edited = tool.file_path ?? tool.notebook_path;
  if (edited) {
    if (input.hook_event_name !== "PostToolUseFailure" && CODE.test(edited)) append("edit", path.basename(edited));
    return;
  }
  // "./gradlew" and ".venv/bin/python" run the same thing as the bare name.
  const command = String(tool.command ?? "").replace(/(^|[\s;&|(])["']?(?:[^\s"';&|]*[\\/])([\w-]+(?:\.exe|\.cmd)?)["']?(?=\s|$)/g, "$1$2");
  // A background command has only started.
  if (!tool.run_in_background && EXECUTES.test(command)) append("check", "");
}

function remind() {
  if (input.stop_hook_active || input.background_tasks?.length) return;
  let events;
  try {
    events = fs.readFileSync(logFile(), "utf8").trim().split("\n").map((line) => JSON.parse(line));
  } catch {
    return;
  }
  const last = events.findLastIndex(([kind]) => kind !== "edit");
  const files = [...new Set(events.slice(last + 1).map(([, name]) => name))];
  if (files.length === 0) return;
  append("reminded", "");
  const shown = files.slice(0, 5).join(", ") + (files.length > 5 ? ` and ${files.length - 5} more` : "");
  process.stdout.write(JSON.stringify({
    decision: "block",
    reason: `SotuRail: ${shown} changed and nothing was executed after that. Run the relevant check now. If none applies, finish and tell the user that this change was not verified.`
  }));
}
