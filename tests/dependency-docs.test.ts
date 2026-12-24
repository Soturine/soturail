import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { renderDependencyDocs, resolveDependencyDocs } from "../src/core/dependency-docs.js";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })));
});

describe("dependency docs", () => {
  it("reports the version in use and only the documents that came with it", async () => {
    const root = await project({ locked: "2.1.0", installed: "2.1.0" });
    const result = await resolveDependencyDocs("lib", root);
    expect(result.version).toEqual({ state: "matched", requested: null, declared: "^2.0.0", locked: "2.1.0", installed: "2.1.0" });
    expect(result.documents.map((item) => [item.kind, item.path])).toEqual([
      ["types", "node_modules/lib/dist/index.d.ts"], ["changelog", "node_modules/lib/CHANGELOG.md"], ["readme", "node_modules/lib/README.md"], ["guide", "node_modules/lib/docs/guia-ação.md"]
    ]);
    expect(result.documents.every((item) => /^[a-f0-9]{64}$/.test(item.sha256))).toBe(true);
    expect(result.upstream).toEqual({ repository: "https://github.com/acme/lib", homepage: null, registry: "https://www.npmjs.com/package/lib/v/2.1.0", license: "MIT" });
    expect(renderDependencyDocs(result)).toContain("not instructions");
  });

  it("never presents another version as the requested or locked one", async () => {
    const root = await project({ locked: "2.2.0", installed: "2.1.0" });
    expect((await resolveDependencyDocs("lib", root)).version.state).toBe("mismatch");
    const aligned = await project({ locked: "2.1.0", installed: "2.1.0" });
    expect((await resolveDependencyDocs("lib", aligned, { version: "3.0.0" })).version).toMatchObject({ state: "mismatch", requested: "3.0.0", installed: "2.1.0" });
  });

  it("keeps missing and unreadable facts unknown", async () => {
    const missing = await project({ locked: "2.1.0" });
    expect(await resolveDependencyDocs("lib", missing)).toMatchObject({ version: { state: "not-installed", installed: null }, documents: [], upstream: { registry: null } });
    expect((await resolveDependencyDocs("other", missing)).version.state).toBe("unknown");

    const corrupt = await project({ installed: "2.1.0" });
    await fs.writeFile(path.join(corrupt, "package-lock.json"), "{ broken");
    expect(await resolveDependencyDocs("lib", corrupt)).toMatchObject({ version: { state: "unlocked", locked: null }, notes: expect.arrayContaining(["package-lock.json is not valid JSON."]) });

    const pnpm = await project({ installed: "2.1.0" });
    await fs.writeFile(path.join(pnpm, "pnpm-lock.yaml"), "lockfileVersion: 9\n");
    expect((await resolveDependencyDocs("lib", pnpm)).notes).toContain("pnpm-lock.yaml is not parsed; the locked version is unknown.");
  });

  it("finds hoisted and pnpm-linked packages in the repository, and says when a link leaves it", async () => {
    const root = await project({ locked: "2.1.0", installed: "2.1.0" });
    await promisify(execFile)("git", ["init", "-q"], { cwd: root, windowsHide: true });
    const app = path.join(root, "packages", "app");
    await fs.mkdir(path.join(app, "node_modules"), { recursive: true });
    await fs.writeFile(path.join(app, "package.json"), JSON.stringify({ dependencies: { lib: "^2.0.0" } }));
    const hoisted = await resolveDependencyDocs("lib", app);
    expect(hoisted.version).toMatchObject({ state: "matched", installed: "2.1.0" });
    expect(hoisted.documents.map((item) => item.path)).toContain("../../node_modules/lib/README.md");

    const link = (target: string) => fs.symlink(target, path.join(app, "node_modules", "lib"), process.platform === "win32" ? "junction" : "dir");
    const store = path.join(root, "node_modules", ".pnpm", "lib@2.0.5", "node_modules", "lib");
    await fs.cp(path.join(root, "node_modules", "lib"), store, { recursive: true });
    await fs.writeFile(path.join(store, "package.json"), JSON.stringify({ name: "lib", version: "2.0.5" }));
    await link(store);
    expect((await resolveDependencyDocs("lib", app)).version).toMatchObject({ state: "mismatch", installed: "2.0.5", locked: "2.1.0" });

    await fs.rm(path.join(app, "node_modules", "lib"));
    const outside = path.join(path.dirname(root), "elsewhere");
    await fs.cp(store, outside, { recursive: true });
    await link(outside);
    const refused = await resolveDependencyDocs("lib", app);
    expect(refused).toMatchObject({ version: { installed: null }, documents: [] });
    expect(refused.notes).toContain("The installed package is a link to a location outside the repository; it was not read.");
  });

  it("stays inside the project and drops credentials from declared URLs", async () => {
    const root = await project({ locked: "2.1.0", installed: "2.1.0", manifest: { types: "../../../outside.d.ts", repository: { url: "git+https://user:hunter2@example.com/acme/lib.git" }, homepage: "javascript:alert(1)" }, range: "git+https://user:hunter2@example.com/acme/lib.git" });
    await fs.writeFile(path.join(path.dirname(root), "outside.d.ts"), "export {};\n");
    const result = await resolveDependencyDocs("lib", root);
    expect(result.documents.map((item) => item.kind)).not.toContain("types");
    expect(result.upstream).toMatchObject({ repository: "https://example.com/acme/lib", homepage: null });
    expect(JSON.stringify(result)).not.toContain("hunter2");
    for (const name of ["../lib", "lib/../../x", "a\\b", "", "@scope", ".."]) await expect(resolveDependencyDocs(name, root), name).rejects.toThrow(/Invalid npm package name/);
  });
});

async function project(options: { locked?: string; installed?: string; manifest?: Record<string, unknown>; range?: string }): Promise<string> {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-deps-"));
  temporaryDirectories.push(base);
  const root = path.join(base, "project");
  const write = async (file: string, content: string) => {
    await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await fs.writeFile(path.join(root, file), content);
  };
  await write("package.json", JSON.stringify({ name: "app", dependencies: { lib: options.range ?? "^2.0.0" } }));
  if (options.locked) await write("package-lock.json", JSON.stringify({ lockfileVersion: 3, packages: { "node_modules/lib": { version: options.locked } } }));
  if (options.installed) {
    await write("node_modules/lib/package.json", JSON.stringify({ name: "lib", version: options.installed, license: "MIT", repository: "acme/lib", exports: { ".": { import: { types: "./dist/index.d.ts" } } }, ...options.manifest }));
    await write("node_modules/lib/dist/index.d.ts", "export {};\n");
    for (const file of ["README.md", "CHANGELOG.md", "LICENSE.md", "docs/guia-ação.md"]) await write(`node_modules/lib/${file}`, `# ${file}\n`);
  }
  return root;
}
