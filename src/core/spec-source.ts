import { promises as fs } from "node:fs";
import path from "node:path";
import { WorkspaceGuard } from "./workspace-guard.js";

// A spec is the prose of a change; the contract is what gets verified. This reads the part of a spec that a
// contract needs, so that nobody writes it twice.

/** What `spec new` writes until somebody replaces it. A contract must not be built on it. */
export const SPEC_PLACEHOLDERS = {
  need: "Describe the user-facing problem and the smallest verifiable outcome.",
  criteria: [
    "Given the feature is used, then the user can inspect the result.",
    "Given a failure occurs, then the user receives a recoverable explanation."
  ]
};

export interface SpecSource {
  title: string;
  intent: string;
  acceptanceCriteria: string[];
  /** Criteria that name their check: `- Text of the criterion (check: \`npm test\`)`. */
  criteriaEvidence: Record<string, string[]>;
  /** Project-relative path of spec.md, to be bound by digest. */
  source: string;
}

export async function readSpecSource(specFolder: string, root = process.cwd()): Promise<SpecSource> {
  const guard = new WorkspaceGuard(root);
  const file = await guard.assertAllowedRead(path.join(specFolder, "spec.md"));
  const source = await guard.projectRelative(file);
  const text = (await fs.readFile(file, "utf8")).replace(/\r\n/g, "\n");
  const title = /^#\s+(?:Spec:\s*)?(.+)$/m.exec(text)?.[1]?.trim() ?? "";
  const intent = section(text, "User Need").split("\n").map((line) => line.trim()).filter(Boolean).join(" ");
  const criteriaEvidence: Record<string, string[]> = {};
  const acceptanceCriteria = bullets(section(text, "Acceptance Criteria")).map((item) => {
    const match = /^(.+?)\s*\(check:\s*`([^`]+)`\)$/.exec(item);
    if (!match?.[1] || !match[2]) return item;
    criteriaEvidence[match[1]] = [match[2]];
    return match[1];
  });
  const missing = [
    ...(title ? [] : ["a title (# Spec: ...)"]),
    ...(intent && intent !== SPEC_PLACEHOLDERS.need ? [] : ["the need, under ## User Need"]),
    ...(acceptanceCriteria.length && !acceptanceCriteria.some((item) => SPEC_PLACEHOLDERS.criteria.includes(item)) ? [] : ["your criteria, as a list under ## Acceptance Criteria"])
  ];
  if (missing.length) throw new Error(`${source} is not ready for a contract. Write ${missing.join("; ")}.`);
  return { title, intent, acceptanceCriteria, criteriaEvidence, source };
}

export function hasPlaceholders(text: string): boolean {
  return [SPEC_PLACEHOLDERS.need, ...SPEC_PLACEHOLDERS.criteria].some((item) => text.includes(item));
}

function section(text: string, heading: string): string {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line.trim().toLowerCase() === `## ${heading.toLowerCase()}`);
  if (start === -1) return "";
  const length = lines.slice(start + 1).findIndex((line) => /^#{1,2}\s/.test(line));
  return lines.slice(start + 1, length === -1 ? undefined : start + 1 + length).join("\n");
}

/** Items of a list, with their continuation lines. */
function bullets(text: string): string[] {
  const items: string[] = [];
  for (const line of text.split("\n")) {
    const item = /^\s*[-*]\s+(?:\[[ xX]\]\s+)?(.+)$/.exec(line)?.[1];
    if (item) items.push(item.trim());
    else if (line.trim() && items.length) items[items.length - 1] += ` ${line.trim()}`;
  }
  return items;
}
