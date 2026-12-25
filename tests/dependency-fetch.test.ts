import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { fetchDependencyDocs, parsePackageSpec, readTar } from "../src/core/dependency-fetch.js";

/** One archive entry. `type` is the tar type flag: 0 file, 2 symbolic link, x PAX header. */
function entry(name: string, content: string, type = "0"): Buffer {
  const header = Buffer.alloc(512);
  const body = Buffer.from(content);
  header.write(name, 0, 100);
  header.write("0000644\0", 100);
  header.write(`${body.length.toString(8).padStart(11, "0")}\0`, 124);
  header.write("00000000000\0", 136);
  header.write("        ", 148);
  header.write(type, 156);
  header.write("ustar\0", 257);
  header.write("00", 263);
  header.write(`${header.reduce((sum, byte) => sum + byte, 0).toString(8).padStart(6, "0")}\0 `, 148);
  return Buffer.concat([header, body, Buffer.alloc((512 - (body.length % 512)) % 512)]);
}
const tar = (...entries: Buffer[]) => Buffer.concat([...entries, Buffer.alloc(1024)]);
const pax = (name: string) => {
  let length = `path=${name}\n`.length + 3;
  while (`${length} path=${name}\n`.length !== length) length = `${length} path=${name}\n`.length;
  return entry("PaxHeader", `${length} path=${name}\n`, "x");
};

describe("package archive reader", () => {
  it("reads files without the top folder and follows long names", () => {
    const long = `package/docs/${"n".repeat(120)}.md`;
    const files = readTar(tar(entry("package/README.md", "hello"), pax(long), entry("short", "long one")));
    expect([...files].map(([name, content]) => [name, content.toString()])).toEqual([["README.md", "hello"], [long.slice(8), "long one"]]);
  });

  it("leaves out links and names that could leave the target or address a device", () => {
    const unsafe = ["package/../../escape.md", "package//abs.md", "package/a\\..\\b.md", "package/C:/x.md", "package/con.md", "package/a/../b.md", "package/x.md:stream"];
    expect([...readTar(tar(...unsafe.map((name) => entry(name, "x")), entry("package/link.md", "", "2"), pax("package/../../pax.md"), entry("p", "x"))).keys()]).toEqual([]);
  });

  it("refuses an archive that is cut short", () => {
    expect(() => readTar(entry("package/README.md", "x".repeat(2000)).subarray(0, 900))).toThrow("damaged");
  });
});

describe("deps fetch", () => {
  let server: Server;
  let project: string;
  const archive = (name: string) => gzipSync(tar(
    entry("package/package.json", JSON.stringify({ name, version: "2.0.0", types: "./types/main.d.ts", repository: "github:acme/lib", scripts: { prepack: "exit 1" } })),
    entry("package/README.md", "# v2"), entry("package/CHANGELOG.md", "## 2.0.0"), entry("package/LICENSE.md", "MIT"),
    entry("package/types/main.d.ts", "export * from './more';"), entry("package/types/more.d.ts", "export declare const a: 1;"), entry("package/index.js", "throw new Error('never run')")
  ));

  beforeAll(async () => {
    server = createServer((request, response) => {
      const name = decodeURIComponent(request.url ?? "").split("/")[1] ?? "";
      const bytes = archive(name === "renamed" ? "other" : name);
      if (request.url?.endsWith(".tgz")) return void response.end(name === "tampered" ? gzipSync(tar(entry("package/README.md", "changed"))) : bytes);
      if (!["lib", "tampered", "renamed"].includes(name)) { response.statusCode = 404; return void response.end("{}"); }
      const { port } = server.address() as AddressInfo;
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify({ name, "dist-tags": { latest: "2.0.0" }, versions: { "2.0.0": { name, version: "2.0.0", dist: { tarball: `http://127.0.0.1:${port}/${name}/-/${name}-2.0.0.tgz`, integrity: `sha512-${createHash("sha512").update(bytes).digest("base64")}` } } } }));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    project = await mkdtemp(path.join(os.tmpdir(), "soturail-fetch-"));
    await writeFile(path.join(project, "package.json"), "{\"name\":\"app\"}");
    // The registry that the project configures is the one that is asked.
    await writeFile(path.join(project, ".npmrc"), `registry=http://127.0.0.1:${(server.address() as AddressInfo).port}/\ncache=${path.join(project, ".npm-cache").replaceAll("\\", "/")}\nfetch-retries=0\nupdate-notifier=false\n`);
  });
  afterAll(async () => {
    server.close();
    await rm(project, { recursive: true, force: true });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("saves the documents and types of the exact version, with the digest of what it read", async () => {
    const result = await fetchDependencyDocs("lib", "2.0.0", "npm", project);
    expect(result.documents.map((item) => [item.kind, item.path])).toEqual([
      ["changelog", ".soturail/deps/npm/lib/2.0.0/CHANGELOG.md"],
      ["readme", ".soturail/deps/npm/lib/2.0.0/README.md"],
      ["types", ".soturail/deps/npm/lib/2.0.0/types/main.d.ts"]
    ]);
    expect(result).toMatchObject({ typeFiles: 2, trust: "untrusted-third-party", source: { kind: "npm-tarball", integrity: expect.stringMatching(/^sha512-/), sha256: createHash("sha256").update(archive("lib")).digest("hex") } });
    expect(await readFile(path.join(project, result.directory, "README.md"), "utf8")).toBe("# v2");
    expect(existsSync(path.join(project, result.directory, "index.js"))).toBe(false);
  }, 60000);

  it("saves nothing when the bytes do not match the registry or the package is another one", async () => {
    await expect(fetchDependencyDocs("tampered", "2.0.0", "npm", project)).rejects.toThrow(/could not download/);
    await expect(fetchDependencyDocs("renamed", "2.0.0", "npm", project)).rejects.toThrow("instead of renamed@2.0.0");
    await expect(fetchDependencyDocs("missing", "2.0.0", "npm", project)).rejects.toThrow(/could not download/);
    for (const name of ["tampered", "renamed", "missing"]) expect(existsSync(path.join(project, ".soturail/deps/npm", name))).toBe(false);
  }, 90000);

  it("accepts only an exact version of a registry package", async () => {
    expect(parsePackageSpec("@scope/lib@1.2.3-beta.1")).toEqual({ name: "@scope/lib", version: "1.2.3-beta.1" });
    for (const spec of ["lib", "lib@latest", "@scope/lib", "lib@^1.0.0"]) expect(() => parsePackageSpec(spec)).toThrow("exact published version");
    for (const [name, version] of [["../lib", "1.0.0"], ["lib", "1.0.0 --registry=http://x"], ["lib", "1.x"], ["https://x/y.tgz", "1.0.0"]] as const) await expect(fetchDependencyDocs(name, version, "npm", project)).rejects.toThrow(/Invalid|exact/);
  });

  it("reads the README of a Python release and reports an unknown one", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      asked.push(url);
      return url.includes("9.9.9") ? new Response("{}", { status: 404 }) : new Response(JSON.stringify({ info: { description: "# Lib", description_content_type: "text/markdown", project_urls: { Source: "https://user:secret@example.com/lib" } } }));
    });
    const result = await fetchDependencyDocs("My_Lib", "1.0", "python", project);
    expect(asked).toEqual(["https://pypi.org/pypi/my-lib/1.0/json"]);
    expect(result.documents).toMatchObject([{ kind: "readme", path: ".soturail/deps/python/My_Lib/1.0/README.md" }]);
    expect(result.upstream.repository).toBe("https://example.com/lib");
    await expect(fetchDependencyDocs("lib", "9.9.9", "python", project)).rejects.toThrow("PyPI has no lib 9.9.9");
  });
});
