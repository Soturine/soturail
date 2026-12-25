export interface DiagramValidationFinding {
  severity: "error" | "warning";
  message: string;
}

export interface DiagramValidationReport {
  schemaVersion: "soturail.diagram.validation.v1";
  valid: boolean;
  findings: DiagramValidationFinding[];
}

export function validateMermaidDiagram(input: string): DiagramValidationReport {
  const findings: DiagramValidationFinding[] = [];
  const text = extractMermaid(input);
  if (!text.trim()) {
    findings.push({ severity: "error", message: "No Mermaid content found." });
    return { schemaVersion: "soturail.diagram.validation.v1", valid: false, findings };
  }
  const declaration = firstStatement(text);
  if (!/^(?:stateDiagram(?:-v2)?\b|(?:flowchart|graph)(?:-elk)?(?:\s+(?:TD|TB|LR|BT|RL))?\s*;?$)/.test(declaration)) {
    if (OTHER_DIAGRAMS.test(declaration)) findings.push({ severity: "warning", message: `Only the declaration was checked: "${declaration.split(/\s/)[0]}" diagrams have no further checks here.` });
    else findings.push({ severity: "error", message: "The first statement is not a Mermaid diagram declaration." });
  }
  const unbalanced = unbalancedLine(text);
  if (unbalanced && /^(?:flowchart|graph)/.test(declaration)) findings.push({ severity: "error", message: `Unclosed bracket or quote: ${unbalanced}` });
  if (/^stateDiagram/.test(declaration)) {
    if (!/\[\*\]\s*-->/.test(text)) findings.push({ severity: "warning", message: "State diagram is missing an initial transition." });
    if (!/-->\s*Verifying|Verifying\s*-->/.test(text)) findings.push({ severity: "warning", message: "State diagram is missing a verification transition." });
    const states = collectStateNames(text);
    const targets = collectTargetStateNames(text);
    for (const state of states) {
      if (!targets.has(state) && !/Draft|Start|\[\*\]/i.test(state)) {
        findings.push({ severity: "warning", message: `State may be unreachable: ${state}` });
      }
    }
  }
  if (/flowchart|graph/.test(text) && /Publish|Release|NpmPublish|GitHubRelease/i.test(text) && !/Test|Audit|Pack|Verify/i.test(text)) {
    findings.push({ severity: "warning", message: "Release diagram should include test/audit/pack verification before publish/release." });
  }
  return {
    schemaVersion: "soturail.diagram.validation.v1",
    valid: findings.every((finding) => finding.severity !== "error"),
    findings
  };
}

const OTHER_DIAGRAMS = /^(?:sequenceDiagram|classDiagram|erDiagram|gantt|pie|journey|gitGraph|mindmap|timeline|quadrantChart|requirementDiagram|C4\w+|sankey(?:-beta)?|xychart(?:-beta)?|block(?:-beta)?|packet(?:-beta)?|architecture(?:-beta)?|kanban|radar(?:-beta)?|treemap(?:-beta)?|zenuml)\b/;

/** After front matter, directives and comments. */
function firstStatement(text: string): string {
  return text.replace(/^\s*---\r?\n[\s\S]*?\r?\n---\r?\n/, "").split(/\r?\n/).map((line) => line.trim()).find((line) => line && !line.startsWith("%%")) ?? "";
}

/** A node label that is not closed on its line. Text in quotes may hold any bracket and span lines. */
function unbalancedLine(text: string): string | null {
  const bare = text.replace(/^\s*%%.*$/gm, "").replace(/"[^"]*"/g, "");
  for (const line of bare.split(/\r?\n/)) {
    // The flag shape opens with ">": A>label].
    const shapes = line.replace(/(\w)>[^\]>]*\]/g, "$1");
    if (shapes.includes('"') || ["[]", "()", "{}"].some(([open, close]) => shapes.split(open!).length !== shapes.split(close!).length)) return line.trim().slice(0, 80);
  }
  return null;
}

function extractMermaid(input: string): string {
  const match = input.match(/```mermaid\s*([\s\S]*?)```/i);
  return match?.[1] ?? input;
}

function collectStateNames(text: string): Set<string> {
  const states = new Set<string>();
  for (const match of text.matchAll(/^\s*([A-Za-z][\w-]*)\s*-->/gm)) {
    if (match[1]) states.add(match[1]);
  }
  return states;
}

function collectTargetStateNames(text: string): Set<string> {
  const states = new Set<string>();
  for (const match of text.matchAll(/-->\s*([A-Za-z][\w-]*)/g)) {
    if (match[1]) states.add(match[1]);
  }
  return states;
}
