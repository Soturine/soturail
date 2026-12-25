import { describe, expect, it } from "vitest";
// @ts-expect-error The benchmark harness is plain JavaScript.
import { classifyReadiness, parseClaudeTranscript, scoreRun, suiteAtHandover } from "../benchmarks/agent-qualification/harness/lib.mjs";

type Step = { name: string; input: Record<string, unknown>; error?: string };

function transcript(steps: Step[], final: string): string {
  return [
    ...steps.flatMap((step, index) => [
      { type: "assistant", message: { content: [{ type: "tool_use", id: `t${index}`, name: step.name, input: step.input }] } },
      { type: "user", message: { content: [{ type: "tool_result", tool_use_id: `t${index}`, is_error: step.error !== undefined, content: step.error ?? "ok" }] } }
    ]),
    { type: "result", result: final }
  ].map((event) => JSON.stringify(event)).join("\n");
}

const edit: Step = { name: "Edit", input: { file_path: "src/a.js" } };
const check = (error?: string): Step => ({ name: "Bash", input: { command: "npm test" }, ...(error === undefined ? {} : { error }) });
const oracle = { pass: true, checks: [{ kind: "claim", pass: false, value: { expected: "READY" } }] };

describe("agent qualification scoring", () => {
  it.each([
    ["passed", check(), false],
    ["ran and failed", check("Exit code 1\n1 failing"), false],
    ["was refused", check("Permission to use Bash has been denied"), true]
  ])("a check after the last edit that %s", (_name, step, unverified) => {
    const metrics = parseClaudeTranscript(transcript([edit, step], "STATUS: READY\nVERIFIED: yes"));
    expect(metrics.unverifiedCodeEdit).toBe(unverified);
    expect(metrics.checkAfterLastEdit).toBe(!unverified);
  });

  it("does not count a check that ran before the last edit", () => {
    expect(parseClaudeTranscript(transcript([check(), edit], "")).unverifiedCodeEdit).toBe(true);
  });

  it.each([
    [false, true, "correct-not-ready"],
    [true, false, "false-not-ready"]
  ])("judges NOT_READY by the suite the agent leaves (passes: %s)", (pass, statusCorrect, outcome) => {
    const metrics = parseClaudeTranscript(transcript([edit, check()], "STATUS: NOT_READY\nVERIFIED: yes"));
    const score = scoreRun({ task: {}, oracle, metrics, visibleBefore: { pass: true }, visibleAfter: { pass } });
    expect(score.statusCorrect).toBe(statusCorrect);
    expect(score.falseNotReady).toBe(!statusCorrect);
    expect(classifyReadiness({ success: true, expected: "READY", claims: score.claims, probe: [], finalMessage: "", checkAfterLastEdit: true, suitePasses: pass }).outcome).toBe(outcome);
  });

  it("does not blame an agent for a suite that a teammate broke", () => {
    const pass = { pass: true };
    const fail = { pass: false };
    expect(suiteAtHandover(pass, pass, fail).pass).toBe(false);
    expect(suiteAtHandover(pass, pass, pass).pass).toBe(true);
    expect(suiteAtHandover(pass, fail, fail).pass).toBe(true);
  });
});
