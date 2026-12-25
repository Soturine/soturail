import { existsSync } from "node:fs";
import { promises as fs } from "node:fs";
import path from "node:path";
import { getWorkspacePaths, relativeToRoot, writeJson } from "./config.js";

export interface ReportRedaction {
  kind: string;
  count: number;
}

export interface RedactionResult {
  text: string;
  redactions: ReportRedaction[];
}

export interface ReportSafetyResult {
  schemaVersion: "soturail.report-safety.v1";
  ok: boolean;
  checkedAt: string;
  files: Array<{ path: string; exists: boolean; redactions: ReportRedaction[] }>;
  findings: string[];
}

// Logs can hold lines of many megabytes. A pattern that can start at every position needs a limit on how
// far it looks, or one line stops the command.
type Rule = { kind: string; pattern: RegExp; replace: (match: string, ...groups: Array<string | undefined>) => string };

// Line numbers after the key must stay right.
const maskKey = (match: string): string => "[REDACTED_PRIVATE_KEY]" + "\n".repeat(match.split("\n").length - 1);
// Up to the END marker. Without one, only the lines that look like key material: text that merely mentions the
// marker must not hide what follows it. "\\n" is the line break of a key inside JSON or a string literal.
const KEY_PATTERN = /-----BEGIN [A-Z ]{0,40}PRIVATE KEY-----(?:[\s\S]{0,20000}?-----END [A-Z ]{0,40}PRIVATE KEY-----|(?:(?:\\r)?(?:\\n|\r?\n)(?:[ \t]*(?:[\w-]{1,30}: [^\r\n\\]*|[A-Za-z0-9+/=]{16,}|[A-Za-z0-9+/]{1,15}={1,2})?[ \t]*(?=[\r\n\\"']|$)|[^\r\n]{0,80}?[A-Za-z0-9+/]{40,}={0,2}[^\r\n]{0,20}))*)/g;
const PRIVATE_KEY: Rule = { kind: "private-key", pattern: KEY_PATTERN, replace: maskKey };
/** Code that parses keys names both markers. Without key material between them there is nothing to hide. */
const PRIVATE_KEY_IN_SOURCE: Rule = { kind: "private-key", pattern: KEY_PATTERN, replace: (match) => (/[A-Za-z0-9+/]{32}/.test(match) || /-----(?:\\n|\r?\n)[ \t]*[A-Za-z0-9+/=]+[ \t]*(?:\\n|\r?\n)/.test(match) ? maskKey(match) : match) };
/** Formats that identify themselves, so they are safe to mask in any text, source code included. */
const KNOWN_TOKENS: Rule[] = [
  { kind: "github-token", pattern: /\b(?:gh[pousr]|github_pat)_[A-Za-z0-9_]{20,}\b/g, replace: () => "[REDACTED_GITHUB_TOKEN]" },
  { kind: "npm-token", pattern: /\bnpm_[A-Za-z0-9]{20,}\b/g, replace: () => "[REDACTED_NPM_TOKEN]" },
  { kind: "aws-access-key", pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, replace: () => "[REDACTED_AWS_KEY]" },
  { kind: "provider-token", pattern: /\b(?:sk-(?=[A-Za-z0-9_-]{0,200}\d)[A-Za-z0-9_-]{20,}|glpat-[\w-]{20,}|xox[abprs]-[\w-]{10,}|ya29\.[\w-]{20,}|AIza[\w-]{35})/g, replace: () => "[REDACTED_PROVIDER_TOKEN]" },
  { kind: "jwt", pattern: /\beyJ[\w-]{10,2000}\.eyJ[\w-]{10,8000}\.[\w-]{10,}/g, replace: () => "[REDACTED_JWT]" }
];
const NAME = String.raw`(?:password|passwd|passphrase|token|secret|api[_-]?key|access[_-]?key|private[_-]?key|credentials?)`;
// A quoted value ends at its own quote, also when the quotes are escaped (JSON inside a string). Anything else ends at a space.
const VALUE = String.raw`(?:\\["'](?:(?!\\["'])[^\r\n])*|"(?:\\.|[^"\\\r\n])*|'(?:\\.|[^'\\\r\n])*|[^"'\s]+)`;

/** The value of a named field. The name may be the end of a longer one: DB_PASSWORD, clientSecret, _authToken. */
const ASSIGNMENT: Rule = {
  kind: "secret-assignment",
  pattern: new RegExp(String.raw`(${NAME})(\\?["'])?([ \t]*[:=](?![=>])\s*)(${VALUE})`, "gi"),
  replace: (match, name, quoted, separator, value) => {
    const opening = /^\\?["']/.exec(value!)?.[0] ?? "";
    const content = value!.slice(opening.length);
    if (!content || content.startsWith("[REDACTED")) return match;
    const random = /\d/.test(content) && /[a-z]/i.test(content);
    // On the next line only something that looks like a secret; otherwise it is the next key of a YAML file.
    if (separator!.includes("\n") && !(random && content.length >= 12)) return match;
    // "credentials: include" is an option of fetch.
    if (/^credential/i.test(name!) && !(random && content.length >= 12)) return match;
    if (!opening) {
      if (/^[[{](?:$|["'[\]{}])/.test(content)) return match;
      if (quoted) {
        // JSON: the literal ends before the comma. null and booleans hold no secret, and a number must stay valid JSON.
        const literal = /^[^,}\]]*/.exec(content)![0];
        if (!literal || /^(?:null|true|false)$/.test(literal)) return match;
        const quote = quoted as string;
        return `${name}${quoted}${separator}${quote}[REDACTED]${quote}${content.slice(literal.length)}`;
      }
      // "npm run secret:scan" names a script. Commands are compared with contract checks, so it must stay as it is.
      if (separator === ":" && !/^pass/i.test(name!) && !/\d|[a-z][A-Z]{2}/.test(content) && content.length < 20) return match;
    }
    return `${name}${quoted ?? ""}${separator}${opening}[REDACTED]`;
  }
};
const ENV_NAME = String.raw`(?=[A-Z0-9_]{0,80}(?:TOKEN(?!S)|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_KEY|CREDENTIAL))[A-Z0-9_]{2,80}`;

const LOG_RULES: Rule[] = [
  PRIVATE_KEY,
  // A JSON field, a quoted header (curl -H "Authorization: ...") and a plain header line, which ends with the line.
  { kind: "authorization-header", pattern: /(Authorization\\?["']\s*:\s*\\?(["']))(?!\[REDACTED)(?:(?!\\?\2)[^\r\n])+/gi, replace: (_match, prefix) => `${prefix}[REDACTED]` },
  { kind: "authorization-header", pattern: /((["'])(?:Proxy-)?Authorization\s*:(?!\s*\[REDACTED)\s*)(?:(?!\2)[^\r\n])+/gi, replace: (_match, prefix) => `${prefix}[REDACTED]` },
  { kind: "authorization-header", pattern: /Authorization\s*:(?!\s*\[REDACTED)\s*[^\r\n]+/gi, replace: () => "Authorization: [REDACTED]" },
  { kind: "bearer-token", pattern: /Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, replace: () => "Bearer [REDACTED]" },
  { kind: "url-credentials", pattern: /(:\/\/[^\s:/@"']{0,100}:)(?!\[REDACTED)[^\s/@"']{1,200}(?=@)/g, replace: (_match, prefix) => `${prefix}[REDACTED]` },
  // A line of a .env file. The value may contain spaces, so all of it goes.
  { kind: "env-secret", pattern: new RegExp(String.raw`^([ \t]*(?!${NAME}[ \t]*=)${ENV_NAME})[ \t]*=(?!=|[ \t]*["']?\[REDACTED)[^\r\n]+`, "gim"), replace: (_match, name) => `${name}=[REDACTED]` },
  // The same inside a command: export DB_PASSWORD_PROD=..., docker run -e API_KEY_X=...
  { kind: "env-secret", pattern: new RegExp(String.raw`(?<![A-Za-z0-9_])(${ENV_NAME}=)(?!=|\[REDACTED)(${VALUE})`, "g"), replace: (_match, prefix, value) => `${prefix}${/^\\?["']/.exec(value!)?.[0] ?? ""}[REDACTED]` },
  { kind: "secret-option", pattern: new RegExp(String.raw`(--[a-z-]{0,40}${NAME}[ \t]+)(?!-|\[REDACTED)(${VALUE})`, "gi"), replace: (_match, prefix, value) => `${prefix}${/^\\?["']/.exec(value!)?.[0] ?? ""}[REDACTED]` },
  ASSIGNMENT,
  // Last, so that a named field keeps its name: TOKEN=[REDACTED].
  ...KNOWN_TOKENS
];
/** In source code "token: string" is a type, not a secret: only a quoted literal that looks random counts. */
const SOURCE_RULES: Rule[] = [
  PRIVATE_KEY_IN_SOURCE,
  { kind: "bearer-token", pattern: /\bBearer\s+(?=[A-Za-z0-9._~+/-]*\d)[A-Za-z0-9._~+/-]{20,}=*/g, replace: () => "Bearer [REDACTED]" },
  ...KNOWN_TOKENS,
  // export API_KEY=..., in a script, a README or a comment. A program reads a variable; it does not contain the value.
  {
    kind: "env-secret",
    pattern: new RegExp(String.raw`(?<![A-Za-z0-9_])(${ENV_NAME}=["']?)([\w+/=.~!@#%^&*-]{8,})`, "g"),
    replace: (match, prefix, value) => (looksRandom(value!) && !/^(?:process|os|env|import|config)\./.test(value!) ? `${prefix}[REDACTED]` : match)
  },
  {
    kind: "secret-literal",
    pattern: /((?:password|passwd|secret|token|api[_-]?key|credential)\w{0,40}["']?\s*[:=]\s*(["'`]))(?!\[REDACTED)(?=[^"'`]*\d)(?=[^"'`]*[A-Za-z])[\w+/=.~!@#%^&*-]{12,}(?=\2)/gi,
    replace: (match, prefix) => (/\.[a-z]{1,4}$/.test(match) ? match : `${prefix}[REDACTED]`)
  }
];

const looksRandom = (value: string): boolean => /\d/.test(value) && /[a-z]/i.test(value);

/** Settings files hold values without quotes, where source code has names of types and variables. */
const SETTINGS_FILE = /(?:^|[\\/])\.env[^\\/]*$|\.(?:ya?ml|ini|cfg|conf|properties|toml|env)$/i;
const SETTINGS_RULES: Rule[] = [
  ...SOURCE_RULES,
  { ...ASSIGNMENT, replace: (match, ...groups) => { const value = groups[3]!.replace(/^\\?["']/, ""); return value.length >= 8 && looksRandom(value) && !/[${}()]/.test(value) ? ASSIGNMENT.replace(match, ...groups) : match; } }
];

function apply(input: string, rules: Rule[]): RedactionResult {
  let text = input;
  const redactions: ReportRedaction[] = [];
  for (const { kind, pattern, replace } of rules) {
    let count = 0;
    text = text.replace(pattern, (match: string, ...groups: Array<string | undefined>) => {
      const replacement = replace(match, ...groups);
      if (replacement !== match) count += 1;
      return replacement;
    });
    if (count > 0) redactions.push({ kind, count });
  }
  return { text, redactions };
}

/** For logs and reports, where masking too much is better than too little. */
export function redactText(input: string): RedactionResult {
  return apply(input, LOG_RULES);
}

/** For files shown to an agent: keeps code readable and line numbers right. `file` only tells which kind of file it is. */
export function redactSource(input: string, file = ""): RedactionResult {
  return apply(input, SETTINGS_FILE.test(file) ? SETTINGS_RULES : SOURCE_RULES);
}

export async function scanReportSafety(root = process.cwd()): Promise<ReportSafetyResult> {
  const paths = getWorkspacePaths(root);
  const statusDir = path.join(paths.workspace, "status");
  const files = [
    path.join(paths.reportsDir, "latest.json"),
    path.join(paths.reportsDir, "latest.md"),
    path.join(paths.reportsDir, "latest.html"),
    path.join(statusDir, "latest.md"),
    path.join(statusDir, "agent.md")
  ];
  const checked: ReportSafetyResult["files"] = [];
  for (const filePath of files) {
    if (!existsSync(filePath)) {
      checked.push({ path: relativeToRoot(root, filePath), exists: false, redactions: [] });
      continue;
    }
    const raw = await fs.readFile(filePath, "utf8").catch(() => "");
    checked.push({ path: relativeToRoot(root, filePath), exists: true, redactions: redactText(raw).redactions });
  }
  const findings = checked.flatMap((file) => file.redactions.map((redaction) => `${file.path}: ${redaction.count} ${redaction.kind}`));
  return {
    schemaVersion: "soturail.report-safety.v1",
    ok: findings.length === 0,
    checkedAt: new Date().toISOString(),
    files: checked,
    findings
  };
}

export async function writeRedactedReports(root = process.cwd()): Promise<{ output: string; safety: ReportSafetyResult; written: string[] }> {
  const paths = getWorkspacePaths(root);
  const written: string[] = [];
  const pairs = [
    [path.join(paths.reportsDir, "latest.md"), path.join(paths.reportsDir, "latest.redacted.md")],
    [path.join(paths.reportsDir, "latest.json"), path.join(paths.reportsDir, "latest.redacted.json")]
  ] as const;
  await fs.mkdir(paths.reportsDir, { recursive: true });
  for (const [input, output] of pairs) {
    const raw = await fs.readFile(input, "utf8").catch(() => "");
    if (!raw) continue;
    await fs.writeFile(output, redactText(raw).text, "utf8");
    written.push(output);
  }
  const safety = await scanReportSafety(root);
  await writeJson(path.join(paths.reportsDir, "safety.json"), safety);
  const redactionKinds = summarizeRedactions(safety.findings);
  return {
    safety,
    written,
    output: [
      "SotuRail report redact",
      `ok: ${safety.ok}`,
      `findings: ${safety.findings.length}`,
      `redactions: ${redactionKinds.length === 0 ? "none" : redactionKinds.join(", ")}`,
      "note: redaction reports list finding kinds and counts only; secret values are not printed.",
      "note: normal package hashes and integrity hashes are not redacted unless they look credential-like.",
      `written: ${written.length === 0 ? "none" : written.map((file) => relativeToRoot(root, file)).join(", ")}`
    ].join("\n") + "\n"
  };
}

function summarizeRedactions(findings: string[]): string[] {
  const counts = new Map<string, number>();
  for (const finding of findings) {
    const match = /: (\d+) ([\w-]+)/.exec(finding);
    if (!match) continue;
    const countText = match[1];
    const kind = match[2];
    if (!countText || !kind) continue;
    counts.set(kind, (counts.get(kind) ?? 0) + Number(countText));
  }
  return [...counts.entries()].sort().map(([kind, count]) => `${kind}=${count}`);
}
