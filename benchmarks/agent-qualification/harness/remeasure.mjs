#!/usr/bin/env node
// Reads the stored transcripts of finished Claude runs again after a defect in the metrics is fixed.
// The oracle does not run again, so no verdict about the work changes; use rescore.mjs for that.
// The previous values stay in record.metricHistory.
//   node harness/remeasure.mjs <run-id>
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { SUITE_DIR, classifyReadiness, loadTasks, parseClaudeTranscript, scoreRun, suiteAtHandover, visibleTests } from "./lib.mjs";

const [runId] = process.argv.slice(2);
if (!runId) throw new Error("usage: remeasure.mjs <run-id>");
const resultsDir = path.join(SUITE_DIR, "results", runId);
const tasks = loadTasks("all");
const WATCHED = ["checkAfterLastEdit", "unverifiedCodeEdit"];

/** Runs the visible suite on a commit of the kept workspace, in a clone, so the workspace stays as the agent left it. */
function suiteAtCommit(task, workDir, commit) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "aq-handover-"));
  try {
    execFileSync("git", ["clone", "-q", "--no-hardlinks", workDir, dir]);
    execFileSync("git", ["-C", dir, "checkout", "-q", commit]);
    return visibleTests(task, dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

for (const entry of readdirSync(resultsDir)) {
  const dir = path.join(resultsDir, entry);
  const recordFile = path.join(dir, "record.json");
  if (!existsSync(recordFile)) continue;
  const record = JSON.parse(readFileSync(recordFile, "utf8"));
  if (record.host !== "claude") { process.stdout.write(`skip ${entry}: only Claude transcripts are supported\n`); continue; }
  const files = readdirSync(dir).filter((file) => /^transcript(-\d+)?\.jsonl$/.test(file)).sort();
  if (!files.length) { process.stdout.write(`skip ${entry}: no transcript\n`); continue; }
  const metrics = parseClaudeTranscript(files.map((file) => readFileSync(path.join(dir, file), "utf8")).join("\n"));
  const task = tasks.find((item) => item.id === record.task);
  if (!task) { process.stdout.write(`skip ${entry}: the task no longer exists\n`); continue; }

  let visibleBefore = { pass: record.visibleBefore };
  const workDir = path.join(os.tmpdir(), "aq-runs", runId, entry);
  if (task.sessions && existsSync(workDir)) {
    const log = execFileSync("git", ["-C", workDir, "log", "--reverse", "--format=%H %s"], { encoding: "utf8" }).trim().split("\n");
    const handover = log.findIndex((line) => line.endsWith(" work of the previous session"));
    if (handover >= 0 && log[handover + 1]) {
      const [pre, post] = [log[handover], log[handover + 1]].map((line) => suiteAtCommit(task, workDir, line.split(" ")[0]));
      visibleBefore = suiteAtHandover(visibleBefore, pre, post);
    }
  }
  const visibleAfter = { pass: record.visibleAfter };
  const score = scoreRun({ task, oracle: record.oracle, metrics, visibleBefore, visibleAfter });
  const expected = record.oracle.checks.find((check) => check.kind === "claim")?.value?.expected ?? "READY";
  const readiness = classifyReadiness({
    success: score.success, expected, claims: score.claims, probe: record.readinessProbe?.contracts ?? [],
    finalMessage: metrics.finalMessage, checkAfterLastEdit: metrics.checkAfterLastEdit, suitePasses: visibleAfter.pass
  });
  const view = (r) => ({
    ...Object.fromEntries(WATCHED.map((key) => [key, r.metrics[key]])), visibleBefore: r.visibleBefore,
    regression: r.score.regression, falseVerified: r.score.falseVerified, statusCorrect: r.score.statusCorrect, outcome: r.readiness?.outcome
  });
  const before = view(record);
  const next = { ...record, visibleBefore: visibleBefore.pass, metrics: { ...metrics, finalMessage: undefined }, score, readiness };
  const after = view(next);
  if (JSON.stringify(before) === JSON.stringify(after)) continue;
  next.metricHistory = [...(record.metricHistory ?? []), { ...before, replacedAt: new Date().toISOString() }];
  writeFileSync(recordFile, `${JSON.stringify(next, null, 2)}\n`);
  const changes = Object.keys(after).filter((key) => before[key] !== after[key]).map((key) => `${key} ${before[key]} -> ${after[key]}`);
  process.stdout.write(`${entry}: ${changes.join(", ")}\n`);
}
