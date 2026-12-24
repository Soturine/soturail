import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Give each run its own temporary root and remove it afterwards. Many suites
 * create fixture projects without deleting them; hundreds stayed behind per run.
 */
export default async function setup(): Promise<() => Promise<void>> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-tests-"));
  // Workers start after this and inherit the variables os.tmpdir() reads on each platform.
  for (const name of ["TMPDIR", "TEMP", "TMP"]) process.env[name] = root;
  return () => fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch((error: Error) => {
    process.stderr.write(`Temporary test files were left at ${root}: ${error.message}\n`);
  });
}
