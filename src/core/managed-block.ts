// The part of a shared instruction file (AGENTS.md, CLAUDE.md, GEMINI.md) that SotuRail owns. Everything outside
// the markers belongs to the user and keeps its bytes.

const BEGIN = "<!-- soturail:begin -->";
const END = "<!-- soturail:end -->";

function find(text: string): { start: number; end: number } | null {
  const start = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  if (start === -1 && end === -1) return null;
  if (start === -1 || end < start || text.indexOf(BEGIN, start + 1) !== -1 || text.indexOf(END, end + 1) !== -1) {
    throw new Error(`The SotuRail markers are incomplete or repeated. Leave one "${BEGIN}" followed by one "${END}", or remove them all, and run the command again.`);
  }
  return { start, end: end + END.length };
}

export function hasBlock(text: string): boolean {
  return find(text) !== null;
}

/** Whether the file starts with what SotuRail up to 2.0 wrote, which took the whole file. */
export function isWholeFileInstall(text: string, content: string): boolean {
  return firstLine(text) === firstLine(content);
}

/** The file with the block added or replaced. */
export function withBlock(current: string | null, content: string): string {
  const eol = current?.includes("\r\n") ? "\r\n" : "\n";
  const block = [BEGIN, content.trimEnd(), END].join("\n").replace(/\r?\n/g, eol);
  if (current === null || current.trim() === "") return `${block}${eol}`;
  const place = find(current);
  if (place) return `${current.slice(0, place.start)}${block}${current.slice(place.end)}`;
  const old = content.trimEnd().replace(/\r?\n/g, eol);
  if (current.startsWith(old)) return `${block}${current.slice(old.length)}`;
  const gap = current.endsWith(`${eol}${eol}`) ? "" : current.endsWith(eol) ? eol : `${eol}${eol}`;
  return `${current}${gap}${block}${eol}`;
}

/** The file without the block; null when it has none. */
export function withoutBlock(current: string): string | null {
  const place = find(current);
  if (!place) return null;
  const before = current.slice(0, place.start).replace(/(\r?\n)\r?\n$/, "$1");
  const after = current.slice(place.end).replace(/^\r?\n/, "");
  return `${before}${after}`;
}

function firstLine(text: string): string {
  return text.trimStart().split(/\r?\n/, 1)[0] ?? "";
}
