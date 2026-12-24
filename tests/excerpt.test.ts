import { spawnSync } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { excerpt } from "../src/compressors/excerpt.js";
import { executeRunCommand } from "../src/commands/run.js";

const fill = (count: number, text: (i: number) => string): string[] => Array.from({ length: count }, (_, i) => text(i));
const quiet = (count: number): string[] => fill(count, (i) => `step ${i} complete`);

/** Rebuilds the line count from what is shown and what each gap admits to hiding. */
function accounted(summary: string): number {
  const body = summary.trimEnd().split("\n").slice(2);
  return body.reduce((total, line) => total + Number(/^\[\.\.\. (\d+) lines? omitted/.exec(line)?.[1] ?? 1), 0);
}

describe("output excerpt", () => {
  it("keeps the failing test name and both values from real node:test output", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-excerpt-"));
    try {
      await fs.writeFile(path.join(root, "a.test.mjs"), `import test from "node:test";import assert from "node:assert/strict";
for(let i=0;i<120;i++)test("passes with error handling "+i,()=>{});
test("rounds the total down",()=>{assert.equal(3,4)});
for(let i=0;i<120;i++)test("later "+i,()=>{});`);
      const { NODE_TEST_CONTEXT: _, ...env } = process.env;
      for (const reporter of ["spec", "tap"]) {
        const raw = spawnSync(process.execPath, ["--test", `--test-reporter=${reporter}`, "a.test.mjs"], { cwd: root, env, encoding: "utf8" }).stdout;
        const summary = excerpt(raw, "id");
        expect(summary).toContain("rounds the total down");
        expect(summary).toMatch(/actual: 3/);
        expect(summary).toMatch(/expected: 4/);
        expect(summary.length).toBeLessThan(raw.length / 2);
      }
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it.each([
    ["pytest assertion", ["    def test_total():", ">       assert total([1, 2]) == 4", "E       assert 3 == 4", "E        +  where 3 = total([1, 2])"]],
    ["merge conflict", ["CONFLICT (content): Merge conflict in src/a.ts"]],
    ["go test", ["--- FAIL: TestTotal (0.00s)", "    total_test.go:9: got 3, want 4"]],
    ["rust panic", ["thread 'total' panicked at src/lib.rs:7:5:", "  left: 3", " right: 4"]],
    ["tsc", ["src/a.ts(3,1): error TS2322: Type 'string' is not assignable to type 'number'."]],
    ["killed process", ["Killed"]],
    ["colored failure", ["\u001B[31m✖ saves the user\u001B[39m"]]
  ])("keeps a %s from the middle of a long log", (_name, lines) => {
    const summary = excerpt([...quiet(400), ...lines, ...quiet(400)].join("\n"), "id");
    for (const line of lines) expect(summary).toContain(line.replace(/\u001B\[\d+m/g, ""));
    expect(accounted(summary)).toBe(800 + lines.length);
  });

  it("finds one real error among thousands of identical warnings", () => {
    const summary = excerpt([...fill(3000, (i) => `warning: unused import on line ${i}`), "error: linking failed for app", ...fill(3000, (i) => `warning: unused import on line ${i}`)].join("\n"), "id");
    expect(summary).toContain("error: linking failed for app");
    expect(summary).toMatch(/omitted, \d+ of them may report a problem/);
    expect(accounted(summary)).toBe(6001);
  });

  it("says when more distinct errors exist than it can show", () => {
    const word = (i: number): string => i.toString(2).replace(/0/g, "a").replace(/1/g, "b");
    const summary = excerpt(fill(5000, (i) => `error in module ${word(i)}`).join("\n"), "id");
    expect(summary.split("\n").length).toBeLessThan(300);
    expect(summary).toMatch(/omitted, \d+ of them may report a problem/);
    expect(accounted(summary)).toBe(5000);
  });

  it("never claims that nothing failed, and keeps contradictory statements side by side", () => {
    const summary = excerpt([...quiet(200), "All tests passed", "3 tests failed", ...quiet(200)].join("\n"), "id");
    expect(summary).toContain("All tests passed\n3 tests failed");
    expect(excerpt(quiet(500).join("\n"), "id")).not.toMatch(/none detected|no failure/i);
  });

  it("returns short output whole and declares what it cuts from very long lines", () => {
    const short = fill(50, (i) => `4ca00062 feat: change ${i}`).join("\n");
    expect(excerpt(short, "id")).toContain(short);
    const long = excerpt(`start${"x".repeat(100_000)}end`, "id");
    expect(long.length).toBeLessThan(1000);
    expect(long).toMatch(/start.*\d+ characters omitted.*end/);
  });

  it("does not leak a secret and repeats the failure when the same command fails again", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-excerpt-run-"));
    try {
      await fs.writeFile(path.join(root, "fail.cjs"), `for(let i=0;i<300;i++)console.log("step "+i+" complete");console.log("error: api_key=sk-test-${"a1B2".repeat(8)} rejected");for(let i=0;i<300;i++)console.log("step "+i+" complete");process.exitCode=3`);
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const result = await executeRunCommand(["node", "fail.cjs"], { summaryOnly: true }, root);
        expect(result.exitCode).toBe(3);
        expect(result.summary).toMatch(/error: .*rejected/);
        expect(result.summary).not.toContain("a1B2a1B2");
      }
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
