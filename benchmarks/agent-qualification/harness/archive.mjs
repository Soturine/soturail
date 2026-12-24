#!/usr/bin/env node
// Keeps per-run benchmark output out of Git history without losing it.
//   pack <run-id> [--out <file>]     redact, checksum and compress one run
//   verify <archive>                 recompute every checksum
//   restore <archive> <directory>    verify, then write into a new directory
// Requires `npm run build` (the redaction rules are the product's own).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { redactText } from "../../../dist/core/report-redaction.js";

const RESULTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../results");
const SCHEMA = "soturail.benchmark-archive.v1";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
/** Local only: transcripts (their digest is in record.json), logs, and host configuration or credentials. */
const isRaw = (file) => /(^|\/)(transcript[^/]*|mcp\.json|codex-home\/.*)$|\.log$/.test(file);

function filesOf(directory) {
  return fs.readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    .sort();
}

export function pack(directory, archive) {
  const names = filesOf(directory);
  const files = names.filter((name) => !isRaw(name)).map((name) => {
    const original = fs.readFileSync(path.join(directory, name));
    const text = original.toString("utf8");
    if (!Buffer.from(text, "utf8").equals(original)) throw new Error(`Not UTF-8 text: ${name}`);
    const { text: content, redactions } = redactText(text);
    return { path: name, sha256: sha256(content), originalSha256: sha256(original), redactions, content };
  });
  if (files.length === 0) throw new Error("Nothing to archive.");
  const manifest = files.map(({ content, ...entry }) => entry);
  const bundle = { schemaVersion: SCHEMA, runId: path.basename(directory), omitted: names.filter(isRaw), manifestSha256: sha256(JSON.stringify(manifest)), files };
  // `wx`: an archive is evidence and is never overwritten.
  fs.writeFileSync(archive, gzipSync(JSON.stringify(bundle), { level: 9 }), { flag: "wx" });
  return open(archive);
}

/** Read an archive and fail unless every checksum matches. */
export function open(archive) {
  const bundle = JSON.parse(gunzipSync(fs.readFileSync(archive)).toString("utf8"));
  if (bundle.schemaVersion !== SCHEMA) throw new Error(`Unsupported archive: ${bundle.schemaVersion}`);
  for (const file of bundle.files) if (sha256(file.content) !== file.sha256) throw new Error(`Checksum mismatch: ${file.path}`);
  if (sha256(JSON.stringify(bundle.files.map(({ content, ...entry }) => entry))) !== bundle.manifestSha256) throw new Error("Checksum mismatch: manifest");
  return bundle;
}

export function restore(archive, directory) {
  const bundle = open(archive);
  const root = path.resolve(directory);
  for (const file of bundle.files) {
    const relative = path.relative(root, path.resolve(root, file.path));
    if (!relative || relative.startsWith("..") || path.isAbsolute(relative) || /[:\\]/.test(file.path)) throw new Error(`Unsafe path in archive: ${file.path}`);
  }
  // Fails when the directory exists: restoring never merges into other results.
  fs.mkdirSync(root);
  for (const file of bundle.files) {
    const target = path.join(root, file.path);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, file.content);
  }
  return bundle;
}

function trackedRuns() {
  const listed = execFileSync("git", ["ls-files", "-z", "--", RESULTS], { cwd: RESULTS, encoding: "utf8" });
  return [...new Set(listed.split("\0").filter((file) => file.includes("/")).map((file) => file.split("/")[0]))].sort();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, target, extra, value] = process.argv.slice(2);
  const report = (bundle) => console.log(`${bundle.runId}: ${bundle.files.length} files verified, ${bundle.files.filter((file) => file.redactions.length).length} redacted, ${bundle.omitted.length} raw files left local`);
  if (command === "pack" && /^[\w.-]+$/.test(target ?? "") && !/^\.+$/.test(target)) report(pack(path.join(RESULTS, target), extra === "--out" ? path.resolve(value) : path.join(RESULTS, `${target}.archive.json.gz`)));
  else if (command === "verify" && target) report(open(target));
  else if (command === "restore" && target && extra) report(restore(target, extra));
  else if (command === "tracked") console.log(trackedRuns().join("\n"));
  else {
    console.error("Usage: archive.mjs pack <run-id> [--out <file>] | verify <archive> | restore <archive> <new-directory> | tracked");
    process.exitCode = 2;
  }
}
