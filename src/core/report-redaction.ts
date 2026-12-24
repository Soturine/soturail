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
type Rule = { kind: string; pattern: RegExp; replace: (match: string, ...groups: string[]) => string };

const PRIVATE_KEY: Rule = {
  kind: "private-key",
  pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  // Line numbers after the key must stay right.
  replace: (match) => "[REDACTED_PRIVATE_KEY]" + "\n".repeat(match.split("\n").length - 1)
};
/** Formats that identify themselves, so they are safe to mask in any text, source code included. */
const KNOWN_TOKENS: Rule[] = [
  { kind: "github-token", pattern: /\b(?:gh[pousr]|github_pat)_[A-Za-z0-9_]{20,}\b/g, replace: () => "[REDACTED_GITHUB_TOKEN]" },
  { kind: "npm-token", pattern: /\bnpm_[A-Za-z0-9]{20,}\b/g, replace: () => "[REDACTED_NPM_TOKEN]" },
  { kind: "aws-access-key", pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, replace: () => "[REDACTED_AWS_KEY]" },
  { kind: "provider-token", pattern: /\b(?:sk-(?=[A-Za-z0-9_-]{0,200}\d)[A-Za-z0-9_-]{20,}|glpat-[\w-]{20,}|xox[abprs]-[\w-]{10,}|ya29\.[\w-]{20,}|AIza[\w-]{35})/g, replace: () => "[REDACTED_PROVIDER_TOKEN]" },
  { kind: "jwt", pattern: /\beyJ[\w-]{10,2000}\.eyJ[\w-]{10,8000}\.[\w-]{10,}/g, replace: () => "[REDACTED_JWT]" }
];
const LOG_RULES: Rule[] = [
  PRIVATE_KEY,
  { kind: "authorization-header", pattern: /Authorization["']?\s*:\s*[^\r\n]+/gi, replace: () => "Authorization: [REDACTED]" },
  { kind: "bearer-token", pattern: /Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, replace: () => "Bearer [REDACTED]" },
  // "npm run secret:scan" names a script. Commands are compared with contract checks, so it must stay as it is.
  { kind: "secret-assignment", pattern: /(\b(?:password|token|secret|api[_-]?key)(?:["']?\s*=\s*|["']\s*:\s*|\s*:\s+|:(?=\S{0,200}\d))["']?)(?!\[REDACTED)[^"'\s,}[{]+/gi, replace: (_match, prefix) => `${prefix}[REDACTED]` },
  { kind: "env-secret", pattern: /^([ \t]*(?=[A-Z0-9_]*(?:TOKEN|SECRET|PASSWORD|API_KEY))[A-Z0-9_]+)[ \t]*=[ \t]*(?!\[REDACTED)[^\r\n]+/gim, replace: (_match, name) => `${name}=[REDACTED]` },
  // Last, so that a named field keeps its name: TOKEN=[REDACTED].
  ...KNOWN_TOKENS
];
/** In source code "token: string" is a type, not a secret: only a quoted literal that looks random counts. */
const SOURCE_RULES: Rule[] = [
  PRIVATE_KEY,
  { kind: "bearer-token", pattern: /\bBearer\s+(?=[A-Za-z0-9._~+/-]*\d)[A-Za-z0-9._~+/-]{20,}=*/g, replace: () => "Bearer [REDACTED]" },
  ...KNOWN_TOKENS,
  {
    kind: "secret-literal",
    pattern: /((?:password|passwd|secret|token|api[_-]?key|credential)\w{0,40}["']?\s*[:=]\s*(["'`]))(?!\[REDACTED)(?=[^"'`]*\d)(?=[^"'`]*[A-Za-z])[\w+/=.~!@#%^&*-]{12,}(?=\2)/gi,
    replace: (match, prefix) => (/\.[a-z]{1,4}$/.test(match) ? match : `${prefix}[REDACTED]`)
  }
];

function apply(input: string, rules: Rule[]): RedactionResult {
  let text = input;
  const redactions: ReportRedaction[] = [];
  for (const { kind, pattern, replace } of rules) {
    let count = 0;
    text = text.replace(pattern, (match: string, ...groups: string[]) => {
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

/** For files shown to an agent: keeps code readable and line numbers right. */
export function redactSource(input: string): RedactionResult {
  return apply(input, SOURCE_RULES);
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
