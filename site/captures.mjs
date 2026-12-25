// Runs the CLI of this checkout in a throwaway project. The terminal output on the site is what these commands print.
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const CART = "src/cart.mjs";
const CONTRACT = ".soturail/contracts/checkout-discount.json";

export function captureScenes(repo) {
  const cli = path.join(repo, "dist", "cli.js");
  const root = mkdtempSync(path.join(os.tmpdir(), "soturail-site-"));

  const spawn = (cwd, file, args, input) => {
    const result = spawnSync(file, args, { cwd, input, encoding: "utf8", env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" } });
    if (result.error) throw result.error;
    return { code: result.status, out: `${result.stdout}${result.stderr}`.replaceAll("\\", "/").replace(/\r/g, "").trim() };
  };
  /** One command and its output. `expect` must be in the output, so that a changed behavior stops the build. */
  const step = (args, { expect, pick = (text) => text, code = 0, cwd = root } = {}) => {
    const result = spawn(cwd, process.execPath, [cli, ...args]);
    if (result.code !== code || (expect && !result.out.includes(expect))) {
      throw new Error(`"soturail ${args.join(" ")}" did not do what the site says (exit ${result.code}).\n${result.out}`);
    }
    return { cmd: `soturail ${args.map((arg) => (arg.includes(" ") ? `"${arg}"` : arg)).join(" ")}`, out: pick(result.out) };
  };
  const lines = (pattern) => (text) => text.split("\n").filter((line) => pattern.test(line)).join("\n");
  const verdict = (text) => {
    const { verdict: value, reasons } = JSON.parse(text);
    return [`"verdict": "${value}"`, ...reasons.map((reason) => `  ${reason}`)].join("\n");
  };

  try {
    mkdirSync(path.join(root, "src"));
    mkdirSync(path.join(root, "test"));
    writeFileSync(path.join(root, "package.json"), JSON.stringify({ name: "shop", version: "1.0.0", scripts: { test: "node --test" } }));
    writeFileSync(path.join(root, CART), "export const total = (subtotal) => subtotal - subtotal * 0.1;\n");
    writeFileSync(path.join(root, "test", "cart.test.mjs"), [
      'import test from "node:test";',
      'import assert from "node:assert";',
      'import { total } from "../src/cart.mjs";',
      'test("10% off", () => assert.equal(total(100), 90));',
      ""
    ].join("\n"));
    writeFileSync(path.join(root, "connect.mjs"), 'console.log("connecting with GITHUB_TOKEN=ghp_" + "a1B2".repeat(9));\n');
    writeFileSync(path.join(root, "server.log"), Array.from({ length: 4000 }, (_, i) => i === 3110 ? "ERROR payment declined: card_expired (order 8841)" : `GET /cart ${i} 200`).join("\n"));
    for (const args of [["init", "-q"], ["config", "user.email", "site@example.com"], ["config", "user.name", "site"], ["config", "core.autocrlf", "false"]]) spawn(root, "git", args);
    step(["init"]);
    spawn(root, "git", ["add", "-A"]);
    spawn(root, "git", ["commit", "-qm", "start"]);
    const edit = () => appendFileSync(path.join(root, CART), "export const currency = \"BRL\";\n");
    const undo = () => spawn(root, "git", ["checkout", "-q", "--", CART]);

    const created = step(["contract", "create", "checkout-discount", "--title", "Checkout discount", "--intent", "Apply 10% off to the cart total",
      "--criterion", "tests pass", "--check", "npm test", "--criterion-check", "npm test"], { expect: "Change contract created" });
    const run = step(["run", "--summary-only", "--", "npm", "test"], { expect: "exit 0", pick: lines(/^(✔|ℹ (tests|pass|fail) |\[soturail\])/) });
    const ready = step(["contract", "verify", CONTRACT, "--receipt"], { expect: '"verdict": "ready"', pick: verdict });
    const before = step(["status", "--agent"], { expect: "passed on the current files", pick: lines(/^- check/) });
    edit();
    const after = step(["status", "--agent"], { expect: "ran before the last change", pick: lines(/^- check/) });
    const asserted = step(["contract", "verify", CONTRACT, "--check-passed", "npm test"], { code: 1, expect: "no current recorded passing run", pick: verdict });
    const receipts = step(["contract", "receipts", CONTRACT], { expect: "[stale]" });
    undo();

    const remembered = step(["memory", "add", "Cart totals are in cents", "--file", CART]);
    edit();
    const recalled = step(["memory", "recall", "cart totals"], { expect: "STALE", pick: lines(/^ {2}(STALE|Text):/) });
    undo();

    step(["session", "start", "Discount codes at checkout"]);
    const ended = step(["session", "end", "--summary", "Discount works; refunds still to do"]);
    const resumed = step(["status", "--agent"], { expect: "handoff of the last session", pick: lines(/^- /) });

    step(["hooks", "install", "claude"]);
    const event = JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "git push --force origin main" } });
    const hook = spawn(root, process.execPath, [".claude/hooks/soturail.cjs", "pre"], event);
    if (hook.code !== 2) throw new Error(`The hook did not block git push --force (exit ${hook.code}).\n${hook.out}`);

    const SPEC = ".soturail/specs/001-gift-cards";
    step(["spec", "new", "Gift cards"]);
    writeFileSync(path.join(root, SPEC, "spec.md"), [
      "# Spec: Gift cards", "", "## User Need", "", "Pay with a gift card at checkout.", "",
      "## Acceptance Criteria", "", "- The total never goes below zero (check: `npm test`)", ""
    ].join("\n"));
    const planned = step(["contract", "create", "gift-cards", "--spec", SPEC, "--question", "Can a card expire?"], { expect: "open question q1" });
    step(["run", "--summary-only", "--", "npm", "test"]);
    const open = step(["contract", "verify", ".soturail/contracts/gift-cards.json"], { code: 1, expect: "Question q1 is open", pick: verdict });
    const answered = step(["contract", "revise", ".soturail/contracts/gift-cards.json", "--reason", "owner answered", "--answer", "q1 :: No :: the law forbids it"], { expect: "Contract revision 2" });
    const settled = step(["contract", "verify", ".soturail/contracts/gift-cards.r2.json", "--receipt"], { expect: '"verdict": "ready"', pick: verdict });
    const outcome = step(["contract", "outcome", ".soturail/contracts/gift-cards.r2.json", "--result", "accepted", "--by", "Ana"], { expect: "verdict ready" });
    const outcomes = step(["contract", "outcomes"], { expect: "ready: 1 (accepted 1)" });

    return {
      questions: [{ ...planned, out: planned.out.split("\n").filter((line) => !line.startsWith("baseline")).join("\n") }, open, { ...answered, out: answered.out.split("\n")[0] }, settled],
      outcomes: [outcome, outcomes],
      freshness: [run, before, { edit: CART }, after],
      contract: [{ ...created, out: created.out.split("\n")[0] }, ready, { edit: CART }, asserted, receipts],
      read: [step(["read", "server.log", "--query", "payment declined"], {
        expect: "ERROR payment declined",
        pick: (text) => {
          const all = text.split("\n");
          const hit = all.findIndex((line) => line.includes("ERROR"));
          return ["…", ...all.slice(hit - 2, hit + 3), "…", all.at(-1)].join("\n");
        }
      })],
      secrets: [step(["run", "--summary-only", "--", "node", "connect.mjs"], { expect: "[REDACTED]" })],
      memory: [remembered, { edit: CART }, recalled],
      session: [ended, resumed],
      deps: [step(["deps", "docs", "zod"], { cwd: repo, expect: "zod: matched" })],
      hooks: [{ agent: "git push --force origin main", out: hook.out }],
      mcp: [step(["mcp", "smoke"], { expect: "result: pass" })]
    };
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
