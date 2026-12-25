/**
 * Shortens command output to an excerpt: the start, the end and every failure with the lines around it,
 * in their original order. Every gap says how many lines it hides, so a reader can tell "nothing else
 * happened" from "something was left out". It never states a conclusion about the output.
 */
const SHORT = 60;
const HEAD = 8;
const TAIL = 40;
const BEFORE = 2;
const AFTER = 8;
const BUDGET = 240;
/** The same message many times is one signal. More repeats are left to the raw log. */
const REPEATS = 3;
const LINE_LIMIT = 600;

const ANSI = /\u001B\[[0-9;?]*[ -/]*[@-~]/g;
const SIGNAL = new RegExp([
  String.raw`(?:^|[^\w-])(?:fail(?:ed|ures?|ing|s)?|\w*errors?|\w*exceptions?|fatal|panic(?:ked)?|traceback|assert\w*|expected|actual|received|denied|refused|reject(?:ed|ion)|time[ds]?[ -]?out|conflicts?|abort(?:ed|ing)?|unhandled|segfault|segmentation fault|killed|core dumped|mismatch(?:e[ds])?|undefined|cannot|can't|could not|unable|not found|no such|missing|invalid|warn(?:ing)?s?|vulnerabilit\w+|deprecated|unsafe)(?![\w-])`,
  String.raw`^\s*(?:not ok\b|[✖✗✘×❌]|E {2,}|!)`,
  String.raw`\bERR!|\bTS\d{4,5}\b|\bexit(?:ed)?(?: with)?(?: code| status)?:? [1-9]|\bSIG(?:SEGV|ABRT|KILL|TERM|BUS|ILL|FPE|PIPE)\b`,
  String.raw`\b[1-9]\d* (?:low|moderate|high|critical)\b|\bbelow (?:the )?(?:\w+ )?threshold|\bthreshold\b.*\bnot met`,
  String.raw`^(?:<{7}|>{7})`
].join("|"), "iu");
/** A passing test whose title mentions an error is not a signal. A count is not a title: "PASSED: 10 FAILED: 2". */
const PASSED = /^\s*(?:[✓✔√]|ok\b(?!\s*[,:])|PASS(?:ED)?\b(?!\s*[,:]|\s+\d)|--- PASS)|(?:\.\.\.\s*ok|\sPASSED(?:\s+\[[^\]]*\])?)\s*$/;

/** Minified code or a one-line dump would defeat the line budget. Both ends stay, because either can hold the message. */
function clip(line: string): string {
  const omitted = line.length - LINE_LIMIT;
  return omitted <= 0 ? line : `${line.slice(0, LINE_LIMIT / 2)}[... ${omitted} characters omitted ...]${line.slice(-LINE_LIMIT / 2)}`;
}

export function excerpt(raw: string, rawId: string): string {
  const lines = raw.replace(ANSI, "").replace(/\r\n/g, "\n").trimEnd().split("\n");
  const header = (text: string): string => `${text} Raw log: soturail expand ${rawId}`;
  if (lines.length <= SHORT) return `${header(lines.some((line) => line.length > LINE_LIMIT) ? "All lines, long ones shortened." : "Complete output.")}\n\n${lines.map(clip).join("\n")}\n`;

  const keep = new Set<number>();
  for (let i = 0; i < HEAD; i += 1) keep.add(i);
  for (let i = lines.length - TAIL; i < lines.length; i += 1) keep.add(i);

  const byMessage = new Map<string, number[]>();
  lines.forEach((line, index) => {
    if (!SIGNAL.test(line) || PASSED.test(line)) return;
    const message = line.trim().replace(/\d+/g, "#");
    byMessage.set(message, [...(byMessage.get(message) ?? []), index]);
  });
  // Rare messages first: one real error must not lose its place to a thousand identical warnings.
  const signals = [...byMessage.values()].sort((a, b) => a.length - b.length || a[0]! - b[0]!);
  for (const index of signals.flatMap((positions) => positions.slice(0, REPEATS))) {
    if (keep.size >= BUDGET) break;
    for (let i = Math.max(0, index - BEFORE); i <= Math.min(lines.length - 1, index + AFTER); i += 1) keep.add(i);
  }

  const isSignal = new Set([...byMessage.values()].flat());
  const out: string[] = [];
  let hidden = 0;
  let hiddenSignals = 0;
  const closeGap = (): void => {
    if (hidden > 0) out.push(`[... ${hidden} line${hidden === 1 ? "" : "s"} omitted${hiddenSignals ? `, ${hiddenSignals} of them may report a problem` : ""} ...]`);
    hidden = 0;
    hiddenSignals = 0;
  };
  lines.forEach((line, index) => {
    if (keep.has(index)) {
      closeGap();
      out.push(clip(line));
    } else {
      hidden += 1;
      if (isSignal.has(index)) hiddenSignals += 1;
    }
  });
  closeGap();
  return `${header(`Excerpt: ${keep.size} of ${lines.length} lines.`)}\n\n${out.join("\n")}\n`;
}
