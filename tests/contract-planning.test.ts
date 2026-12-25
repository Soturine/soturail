import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Command } from "commander";
import { registerContractCommand } from "../src/commands/contract.js";
import { createSpec, specStatus, validateSpecs } from "../src/commands/spec.js";
import { evaluateReadiness, matchesFoundationDigest } from "../src/core/change-contract.js";
import { readOutcomes, recordOutcome, summarizeOutcomes } from "../src/core/contract-outcomes.js";
import { buildReadinessSnapshot, readContractFile } from "../src/core/contract-lifecycle.js";
import { recordReadinessReceipt } from "../src/core/readiness-receipt.js";
import { readSpecSource } from "../src/core/spec-source.js";
import { fromJsonTable, toJsonTable } from "../src/core/json-table.js";

const exec = promisify(execFile);
const home = process.cwd();
let root: string;
beforeEach(async () => {
  root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "soturail-planning-")));
  await fs.writeFile(path.join(root, ".gitignore"), ".soturail/\n");
  const git = (...args: string[]) => exec("git", ["-c", "user.name=fixture", "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: root });
  await git("init", "-q");
  await git("add", "-A");
  await git("commit", "-q", "-m", "baseline");
  process.chdir(root);
});
afterEach(async () => {
  process.chdir(home);
  process.exitCode = 0;
  await fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

async function contract(...args: string[]): Promise<string> {
  const program = new Command().exitOverride();
  registerContractCommand(program);
  let output = "";
  const write = process.stdout.write;
  process.stdout.write = ((chunk: string) => { output += chunk; return true; }) as typeof process.stdout.write;
  try {
    await program.parseAsync(["contract", ...args], { from: "user" });
  } finally {
    process.stdout.write = write;
  }
  return output;
}
const load = async (name: string) => (await readContractFile(`.soturail/contracts/${name}.json`)).contract;
const codes = async (name: string) => {
  const parsed = await load(name);
  return evaluateReadiness(parsed, await buildReadinessSnapshot(parsed, root)).details.map((item) => item.code);
};
const SPEC = (limit: number) => `# Spec: Login limit

## User Need

Stop password guessing
without locking people out.

## Acceptance Criteria

- The ${limit}th failure in a minute is refused (check: \`npm test\`)
- The message says when
  to try again
`;

describe("a contract made from a spec", () => {
  it("takes the text from the spec, binds the file and asks for a revision when it changes", async () => {
    const { folder } = await createSpec("Login limit", root);
    expect(await validateSpecs(folder, root)).toContain("WARN spec.md still has the text of the template");
    await expect(contract("create", "login", "--spec", folder)).rejects.toThrow(/not ready for a contract.*User Need.*Acceptance Criteria/);
    expect(await specStatus(root)).toContain("no contract");

    const file = path.join(root, folder, "spec.md");
    await fs.writeFile(file, SPEC(5).replace(/\n/g, "\r\n"));
    expect(await contract("create", "login", "--spec", folder)).toContain("criteria: 2, with a check: 1");
    const first = await load("login");
    expect(first).toMatchObject({
      title: "Login limit",
      intent: "Stop password guessing without locking people out.",
      acceptanceCriteria: ["The 5th failure in a minute is refused", "The message says when to try again"],
      criteriaEvidence: { "The 5th failure in a minute is refused": ["npm test"] },
      foundationSources: [{ path: `${folder.replace(/\\/g, "/")}/spec.md` }]
    });
    expect(await specStatus(root)).toContain("contract login r1");
    expect(await codes("login")).not.toContain("contract_source_changed");

    await fs.writeFile(file, SPEC(9));
    expect(await codes("login")).toContain("contract_source_changed");
    await contract("revise", ".soturail/contracts/login.json", "--reason", "the limit is 9", "--spec", folder);
    const second = await load("login.r2");
    // The check of the criterion that is gone must not stay behind.
    expect(second.criteriaEvidence).toEqual({ "The 9th failure in a minute is refused": ["npm test"] });
    expect(await codes("login.r2")).not.toContain("contract_source_changed");
    expect(await specStatus(root)).toContain("contract login r2");
  });

  it("refuses a spec outside the project", async () => {
    await expect(readSpecSource("../elsewhere", root)).rejects.toThrow();
  });
});

describe("criteria, decisions and questions on the command line", () => {
  const base = ["--title", "T", "--intent", "I", "--risk", "low"];

  it("accepts several criteria and pairs each check with its criterion", async () => {
    await contract("create", "many", ...base, "--criterion", "a", "--criterion", "b", "--criterion-check", "check a", "--check", "x", "--check", "y");
    expect(await load("many")).toMatchObject({ acceptanceCriteria: ["a", "b"], requiredChecks: ["x", "y"], criteriaEvidence: { a: ["check a"] } });
    await expect(contract("create", "more", ...base, "--criterion", "a", "--criterion-check", "1", "--criterion-check", "2")).rejects.toThrow(/more --criterion-check/);
    await expect(contract("create", "none", "--title", "T")).rejects.toThrow(/Missing --intent, --criterion/);
  });

  it("is not ready while a question is open, and keeps the answer as a decision", async () => {
    expect(await contract("create", "ask", ...base, "--criterion", "a", "--decision", "Use tokens :: no cookies in the API", "--question", "Keep old sessions?")).toContain("open question q1: Keep old sessions?");
    expect(await codes("ask")).toContain("question_open");
    const asked = await load("ask");
    expect(matchesFoundationDigest(asked)).toBe(true);
    // Taking the question out of the file is an edit, not an answer.
    expect(matchesFoundationDigest({ ...asked, openQuestions: [] })).toBe(false);

    const file = ".soturail/contracts/ask.json";
    await expect(contract("revise", file, "--reason", "r", "--answer", "q7 :: No :: why")).rejects.toThrow(/No open question q7. Open: q1/);
    await expect(contract("revise", file, "--reason", "r", "--answer", "q1 :: No")).rejects.toThrow(/question id :: decision :: why/);
    await contract("revise", file, "--reason", "owner answered", "--answer", "q1 :: No :: they are few", "--question", "Notify users?");
    expect(await load("ask.r2")).toMatchObject({
      decisions: [{ id: "d1", decision: "Use tokens", rationale: "no cookies in the API" }, { id: "d2", decision: "No", rationale: "they are few", answers: "q1" }],
      openQuestions: [{ id: "q2", question: "Notify users?" }]
    });
    await contract("revise", ".soturail/contracts/ask.r2.json", "--reason", "answered", "--answer", "q2 :: Yes :: law");
    expect((await load("ask.r3")).openQuestions).toBeUndefined();
    expect(await codes("ask.r3")).not.toContain("question_open");
  });
});

describe("outcomes", () => {
  it("links the outcome to the verdict, never changes readiness, and shows edits", async () => {
    await contract("create", "ship", "--title", "T", "--intent", "I", "--risk", "low", "--criterion", "a");
    const parsed = await load("ship");
    await recordOutcome(parsed, { result: "rejected", by: "Ana" }, root);
    const snapshot = await buildReadinessSnapshot(parsed, root);
    const { path: receipt } = await recordReadinessReceipt(parsed, snapshot, evaluateReadiness(parsed, snapshot), root);
    const { outcome } = await recordOutcome(parsed, { result: "accepted", by: "Ana", note: "token=ghp_a1B2a1B2a1B2a1B2a1B2a1B2a1B2a1B2a1B2" }, root);
    expect(outcome).toMatchObject({ receipt: { path: receipt, verdict: "not-ready" }, result: "accepted" });
    expect(outcome.note).not.toContain("a1B2a1B2");
    expect(await codes("ship")).toContain("criterion_unsatisfied");

    const ledger = await readOutcomes(root);
    expect(ledger.problem).toBeNull();
    expect(summarizeOutcomes(ledger.records)).toEqual([{ verdict: "not-ready", total: 1, results: { accepted: 1 } }, { verdict: "no receipt", total: 1, results: { rejected: 1 } }]);
    expect(await contract("outcomes", "--contract", "ship")).toContain("not-ready: 1 (accepted 1)");

    const file = path.join(root, ".soturail", "outcomes", "contract-outcomes.jsonl");
    const [first, second] = (await fs.readFile(file, "utf8")).trim().split("\n");
    await fs.writeFile(file, `${second}\n`);
    expect((await readOutcomes(root)).problem).toMatch(/before outcome 1 was removed/);
    await fs.writeFile(file, `${first!.replace("rejected", "accepted")}\n${second}\n`);
    expect((await readOutcomes(root)).problem).toMatch(/Outcome 1 was edited/);
    await expect(recordOutcome(parsed, { result: "accepted", by: "Ana" }, root)).rejects.toThrow(/Nothing was recorded/);
  });
});

describe("format table", () => {
  it("gives the same records back and keeps a missing field apart from null", () => {
    const rows = [{ id: 1, name: "a,\"b\"\n", tag: null }, { id: 2, name: "", extra: { deep: [1] } }, { id: 3, name: "ç", tag: undefined }];
    const table = toJsonTable(JSON.stringify(rows, null, 2));
    expect(table.text.split("\n")[0]).toBe('["id","name"]');
    expect(fromJsonTable(table.text)).toEqual(JSON.parse(JSON.stringify(rows)));
  });

  it("is smaller for repetitive records, and says where the lists are", () => {
    const items = Array.from({ length: 200 }, (_, id) => ({ id, status: "active", createdAt: "2026-12-25", amount: id * 3 }));
    const { tokens } = toJsonTable(JSON.stringify({ items }), "items");
    expect(tokens.table).toBeLessThan(tokens.minified * 0.6);
    expect(() => toJsonTable(JSON.stringify({ items, total: 1 }))).toThrow(/Lists in it: items; choose one with --key/);
    expect(() => toJsonTable("[1,2]")).toThrow(/not records/);
    expect(() => toJsonTable("{")).toThrow(/not valid JSON/);
  });
});
