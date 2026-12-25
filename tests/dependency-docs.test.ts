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

  it("names the real package of an alias", async () => {
    const root = await project({ installed: "2.1.0", manifest: { name: "@acme/real" }, range: "npm:@acme/real@^2.0.0" });
    const result = await resolveDependencyDocs("lib", root);
    expect(result.upstream.registry).toBe("https://www.npmjs.com/package/@acme/real/v/2.1.0");
    expect(result.notes.join()).toContain("the package is @acme/real");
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
    expect(await resolveDependencyDocs("lib", pnpm)).toMatchObject({ version: { state: "unlocked", locked: null }, notes: expect.arrayContaining(["pnpm-lock.yaml has no entry for this package."]) });
  });

  // Reduced from lockfiles written by pnpm 10, Yarn 1.22 and 4, and Bun 1.
  it.each([
    ["pnpm-lock.yaml", "importers:\n\n  .:\n    dependencies:\n      '@a/lib':\n        specifier: ^2.0.0\n        version: 9.0.0\n      lib:\n        specifier: ^2.0.0\n        version: 2.1.0(peer@1.0.0)\n\n  packages/app:\n    dependencies:\n      lib:\n        specifier: ^1.0.0\n        version: 1.0.0\n\npackages:\n\n  lib@1.0.0:\n    resolution: {integrity: x}\n\n  lib@2.1.0:\n    resolution: {integrity: x}\n", "2.1.0"],
    ["pnpm-lock.yaml", "importers:\n\n  .:\n    dependencies:\n      other:\n        version: 1.0.0\n\npackages:\n\n  lib-extra@3.0.0: {}\n\n  lib@2.1.0: {}\n", "2.1.0"],
    ["pnpm-lock.yaml", "importers:\n\n  .:\n    dependencies:\n      lib:\n        specifier: workspace:*\n        version: link:../lib\n", null],
    ["yarn.lock", '# yarn lockfile v1\n\n\nlib@^1.0.0:\n  version "1.0.0"\n\n"lib@^2.0.0", lib@^2.1.0:\n  version "2.1.0"\n  dependencies:\n    other "1"\n', "2.1.0"],
    ["yarn.lock", '__metadata:\n  version: 10\n\n"lib@npm:^1.0.0":\n  version: 1.0.0\n\n"lib@npm:^2.0.0, lib@npm:^2.1.0":\n  version: 2.1.0\n  resolution: "lib@npm:2.1.0"\n', "2.1.0"],
    ["yarn.lock", "lib@^1.0.0:\n  version \"1.0.0\"\n\nlib@~2.1.0:\n  version \"2.1.0\"\n", null],
    ["bun.lock", '{\n  "packages": {\n    "lib": ["lib@2.1.0", "", {}, "sha512-x"],\n\n    "other/lib": ["lib@1.0.0", "", {}, "sha512-x"],\n  }\n}\n', "2.1.0"]
  ])("reads the locked version from %s (%#)", async (file, content, locked) => {
    const root = await project({ installed: "2.1.0" });
    await fs.writeFile(path.join(root, file), content);
    expect((await resolveDependencyDocs("lib", root)).version).toMatchObject({ state: locked ? "matched" : "unlocked", locked });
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

  describe("Python", () => {
    const uvLock = (...entries: Array<[string, string]>) => `version = 1\n${entries.map(([name, version]) => `\n[[package]]\nname = "${name}"\nversion = "${version}"\nsource = { registry = "https://pypi.org/simple" }\n\n[package.metadata]\nname = "my-lib"\nversion = "9.9.9"\n`).join("")}`;

    it("reads the virtual environment, the lockfile and the declaration", async () => {
      for (const site of [".venv/lib/python3.12/site-packages", ".venv/Lib/site-packages"]) {
        const root = await python({ site, installed: "1.2.0", files: { "uv.lock": uvLock(["other", "3.0"], ["my-lib", "1.2"]) } });
        const result = await resolveDependencyDocs("My.Lib", root);
        expect(result).toMatchObject({ ecosystem: "python", version: { state: "matched", declared: ">=1,<2", locked: "1.2", installed: "1.2.0" }, trust: "untrusted-third-party" });
        expect(result.documents.map((item) => [item.kind, item.path])).toEqual([["readme", `${site}/my_lib-1.2.0.dist-info/METADATA`], ["types", `${site}/my_lib/__init__.py`]]);
        expect(result.upstream).toEqual({ repository: "https://github.com/acme/my-lib", homepage: "https://example.com/", registry: "https://pypi.org/project/my-lib/1.2.0/", license: "MIT" });
      }
    });

    it.each([
      ["poetry.lock", uvLock(["my-lib", "1.3.0"]), "mismatch", "1.3.0"],
      ["Pipfile.lock", JSON.stringify({ default: { "my-lib": { version: "==1.2.0" } } }), "matched", "1.2.0"],
      ["requirements.txt", "# pins\nother==1\nmy_lib[fast]==1.2.0 ; python_version > '3' \\\n    --hash=sha256:aa\n", "matched", "1.2.0"],
      ["constraints.txt", "my-lib==1.2.0\n", "matched", "1.2.0"],
      ["requirements.txt", "my-lib>=1.2.0\n", "unlocked", null],
      ["uv.lock", uvLock(["my-lib", "1.2.0"], ["my-lib", "1.1.0"]), "unlocked", null],
      ["uv.lock", uvLock(["other", "1.2.0"]), "unlocked", null]
    ])("reads %s (%#)", async (file, content, state, locked) => {
      const root = await python({ installed: "1.2.0", files: { [file]: content } });
      expect((await resolveDependencyDocs("my-lib", root)).version).toMatchObject({ state, locked, installed: "1.2.0" });
    });

    it("finds the declaration only where dependencies are declared", async () => {
      const declared = async (pyproject: string) => (await resolveDependencyDocs("my-lib", await python({ files: { "pyproject.toml": pyproject } }))).version.declared;
      expect(await declared('[project]\nname = "app"\ndependencies = [\n  "x[a]>=1", # "my-lib==0"\n  "my_lib[b] ~= 1.4; python_version > \'3.8\'",\n]\n')).toBe("~= 1.4");
      // Ran for longer than anyone would wait before the expression had a single way to read a comment.
      expect(await declared("[project]\ndependencies = [" + "#".repeat(5000))).toBeNull();
      expect(await declared('[dependency-groups]\ndev = ["my-lib"]\n')).toBe("any version");
      expect(await declared('[tool.poetry.group.dev.dependencies]\nmy-lib = { version = "^1.0", extras = ["b"] }\n')).toBe("^1.0");
      expect(await declared('[project]\nname = "my-lib"\nkeywords = ["my-lib"]\ndependencies = []\n[tool.x]\nitems = ["my-lib>=3"]\n')).toBeNull();
      expect(await declared('[project]\ndependencies = ["my-lib @ git+https://user:hunter2@example.com/x.git"]\n')).not.toContain("hunter2");
    });

    it("keeps missing facts unknown and rejects unsafe names", async () => {
      const root = await python({ files: { "uv.lock": uvLock(["my-lib", "1.2.0"]) } });
      const missing = await resolveDependencyDocs("my-lib", root);
      expect(missing.version).toMatchObject({ state: "not-installed", installed: null, locked: "1.2.0" });
      expect(missing.notes).toContain("No .venv or venv in the project. An environment outside the repository is not read.");
      expect((await resolveDependencyDocs("nope", root)).version.state).toBe("unknown");
      expect((await resolveDependencyDocs("my-lib", await python({ installed: "1.2.0+cu118", files: { "requirements.txt": "my-lib==1.2.0" } }))).version.state).toBe("matched");
      for (const name of ["../lib", "a/b", "@scope/lib", "", ".."]) await expect(resolveDependencyDocs(name, root), name).rejects.toThrow(/Invalid Python package name/);
    });

    it("reads a requirements file in UTF-16, as Windows PowerShell writes it", async () => {
      const root = await python({ installed: "1.2.0" });
      const little = Buffer.from("\uFEFFmy-lib==1.2.0\r\n", "utf16le");
      for (const bytes of [little, Buffer.from(little).swap16()]) {
        await fs.writeFile(path.join(root, "requirements.txt"), bytes);
        expect((await resolveDependencyDocs("my-lib", root)).version).toMatchObject({ state: "matched", locked: "1.2.0" });
      }
    });

    it("finds a package installed with egg-info", async () => {
      const site = ".venv/lib/python3.12/site-packages";
      const info = `${site}/my_lib-1.2.0-py3.12.egg-info/PKG-INFO`;
      const root = await python({ files: { ".venv/pyvenv.cfg": "version = 3.12.0\n", [info]: "Metadata-Version: 2.1\nName: my-lib\nVersion: 1.2.0\n\n# My lib\n" } });
      expect(await resolveDependencyDocs("my-lib", root)).toMatchObject({ version: { installed: "1.2.0" }, documents: [{ kind: "readme", path: info }] });
    });

    it("prefers npm in a mixed project unless told otherwise", async () => {
      const root = await python({ installed: "1.2.0", files: { "package.json": "{}" } });
      const npm = await resolveDependencyDocs("my-lib", root);
      expect(npm.ecosystem).toBe("npm");
      expect(npm.notes.join()).toContain("--ecosystem python");
      expect(await resolveDependencyDocs("my-lib", root, { ecosystem: "python" })).toMatchObject({ ecosystem: "python", version: { installed: "1.2.0" } });
    });
  });
});

async function python(options: { site?: string; installed?: string; files?: Record<string, string> }): Promise<string> {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-deps-"));
  temporaryDirectories.push(base);
  const site = options.site ?? ".venv/lib/python3.12/site-packages";
  const info = `${site}/my_lib-${options.installed}.dist-info`;
  const files: Record<string, string> = {
    "pyproject.toml": '[project]\nname = "app"\ndependencies = ["my-lib>=1,<2"]\n',
    ...(options.installed ? {
      ".venv/pyvenv.cfg": "version = 3.12.0\n",
      [`${info}/METADATA`]: `Metadata-Version: 2.4\nName: my-lib\nVersion: ${options.installed}\nLicense-Expression: MIT\nProject-URL: Homepage, https://example.com\nProject-URL: Source, https://github.com/acme/my-lib\n\n# My lib\nVersion: 9.9.9\n`,
      [`${info}/RECORD`]: "my_lib/__init__.py,sha256=x,1\nmy_lib/py.typed,,\n_my_lib/__init__.pyi,,\n../../../outside/__init__.pyi,,\n",
      [`${site}/my_lib/__init__.py`]: "\n"
    } : {}),
    ...options.files
  };
  for (const [file, content] of Object.entries(files)) {
    await fs.mkdir(path.dirname(path.join(base, file)), { recursive: true });
    await fs.writeFile(path.join(base, file), content);
  }
  return base;
}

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
