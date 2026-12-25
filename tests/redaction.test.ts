import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Command } from "commander";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerExpandCommand } from "../src/commands/expand.js";
import { formatFile } from "../src/commands/format.js";
import { runIndex } from "../src/commands/index.js";
import { addMemory, approveMemory, proposeMemory } from "../src/commands/memory.js";
import { readCommand } from "../src/commands/read.js";
import { executeRunCommand } from "../src/commands/run.js";
import { offloadContext, selectContext } from "../src/core/context-intelligence.js";
import { collectEvidence } from "../src/core/evidence-provenance.js";
import { readMcpResource } from "../src/core/mcp-resources.js";
import { callMcpTool } from "../src/core/mcp-tools.js";
import { captureMemoryFromFile, rememberMemory } from "../src/core/memory-rail.js";
import { inspectRaw } from "../src/core/raw-lifecycle.js";
import { redactSource, redactText } from "../src/core/report-redaction.js";

// Built at run time so that secret scanners do not flag this file.
const GITHUB = `ghp_${"Ab3".repeat(12)}`;
const samples: Array<[string, string]> = [
  ["GitHub", GITHUB],
  ["GitHub fine-grained", `github_pat_${"Ab3_".repeat(8)}`],
  ["npm", `npm_${"Ab3".repeat(12)}`],
  ["AWS", `AKIA${"AB3D".repeat(4)}`],
  ["provider", `sk-proj-${"Ab3".repeat(12)}`],
  ["Slack", `xoxb-${"123-".repeat(4)}abc`],
  ["JWT", `eyJ${"a1".repeat(8)}.eyJ${"b2".repeat(8)}.${"c3".repeat(8)}`]
];

describe("secret redaction", () => {
  it.each(samples)("masks a %s token in logs and in source", (_name, token) => {
    for (const redact of [redactText, redactSource]) {
      const result = redact(`before ${token} after`);
      expect(result.text).not.toContain(token);
      expect(result.text).toMatch(/^before \[REDACTED_\w+\] after$/);
      expect(result.redactions).toHaveLength(1);
    }
  });

  it("names the field in logs and keeps JSON valid", () => {
    expect(redactText("password=hunter2 next").text).toBe("password=[REDACTED] next");
    expect(redactText("  NPM_TOKEN = abc def\nok").text).toBe("  NPM_TOKEN=[REDACTED]\nok");
    expect(JSON.parse(redactText('{"token":"abc123","n":1}').text)).toEqual({ token: "[REDACTED]", n: 1 });
  });

  it.each([
    ["export OPENAI_API_KEY=synthABC1", "export OPENAI_API_KEY=[REDACTED]"],
    ["docker run -e POSTGRES_PASSWORD=synthpw1 -d db", "docker run -e POSTGRES_PASSWORD=[REDACTED] -d db"],
    ["npx cross-env GITHUB_TOKEN=synthABC1 npm test", "npx cross-env GITHUB_TOKEN=[REDACTED] npm test"],
    ["export AWS_SECRET_ACCESS_KEY_OLD='synth abc'", "export AWS_SECRET_ACCESS_KEY_OLD='[REDACTED]'"],
    ["DB_PASSWORD: synthpw1", "DB_PASSWORD: [REDACTED]"],
    ["clientSecret: synthpw1 ok", "clientSecret: [REDACTED] ok"],
    ["//registry.npmjs.org/:_authToken=synthABC1", "//registry.npmjs.org/:_authToken=[REDACTED]"],
    [`credential: ${"aB3".repeat(20)}`, "credential: [REDACTED]"],
    ["password=ab,cdSYNTH next", "password=[REDACTED] next"],
    ['password="my long phrase" next', 'password="[REDACTED]" next'],
    ["password:correcthorse", "password:[REDACTED]"],
    ["token:abcdefSYNTH", "token:[REDACTED]"],
    ["Your API token:\n\n  synthABC12345", "Your API token:\n\n  [REDACTED]"],
    ["login --token synthABC --verbose", "login --token [REDACTED] --verbose"],
    ["postgres://app:synthpw1@db:5432/x", "postgres://app:[REDACTED]@db:5432/x"],
    ['curl -H "Authorization: Basic c3ludGg=" https://x.invalid', 'curl -H "Authorization: [REDACTED]" https://x.invalid'],
    ['Authorization: Digest username="u", response="synth1"', "Authorization: [REDACTED]"],
    [String.raw`{"body":"{\"password\":\"synthpw1\",\"n\":1}"}`, String.raw`{"body":"{\"password\":\"[REDACTED]\",\"n\":1}"}`]
  ])("masks only the value in %s", (input, expected) => {
    expect(redactText(input).text).toBe(expected);
    expect(redactText(expected)).toEqual({ text: expected, redactions: [] });
  });

  it("keeps JSON valid and complete, whatever type the value has", () => {
    const value = { token: null, secret: false, password: 12345, apiKey: 'a"b,c}', headers: { Authorization: "Bearer abc" }, failed: 3 };
    for (const space of [0, 2]) {
      expect(JSON.parse(redactText(JSON.stringify(value, null, space)).text)).toEqual({ token: null, secret: false, password: "[REDACTED]", apiKey: "[REDACTED]", headers: { Authorization: "[REDACTED]" }, failed: 3 });
    }
  });

  it("leaves counts, options and nested settings alone", () => {
    for (const text of ["max_tokens=4096", "tokens: 512", "fetch(url, { credentials: include })", "if (token == null) return", "secrets:\n  name: app", "token: {"]) expect(redactText(text)).toEqual({ text, redactions: [] });
  });

  it("does not hide the lines after a private key marker that has no end", () => {
    const log = "not a PEM: expected -----BEGIN PRIVATE KEY----- header\nFAIL payments.test.ts\nTests: 3 failed, 0 passed";
    expect(redactText(log).text).toBe(log.replace("-----BEGIN PRIVATE KEY-----", "[REDACTED_PRIVATE_KEY]"));
    const code = 'if (!value.startsWith("-----BEGIN PRIVATE KEY-----")) throw new Error("no key");\nconst end = "-----END PRIVATE KEY-----";\nexport const a = 1;';
    expect(redactSource(code)).toEqual({ text: code, redactions: [] });
    const body = Array.from({ length: 20 }, () => "MIIEvQIB".repeat(8)).join("\n");
    for (const cut of [`-----BEGIN RSA PRIVATE KEY-----\n${body}\nabCD==\nnext step`, `-----BEGIN PRIVATE KEY-----\n${body.replaceAll("\n", "\n12:01 | ")}\nnext step`]) {
      for (const redact of [redactText, redactSource]) {
        expect(redact(cut).text).not.toMatch(/MIIE|abCD/);
        expect(redact(cut).text).toMatch(/\nnext step$/);
        expect(redact(cut).text.split("\n")).toHaveLength(cut.split("\n").length);
      }
    }
    expect(redactText(JSON.stringify({ key: `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----\n`, n: 1 })).text).toBe('{"key":"[REDACTED_PRIVATE_KEY]\\n","n":1}');
  });

  it("leaves command names that only mention a secret unchanged", () => {
    for (const command of ["npm run secret:scan", "npm run token:refresh -- --all", "git commit -m 'rotate token'"]) expect(redactText(command)).toEqual({ text: command, redactions: [] });
  });

  it("stays fast on very long lines", () => {
    const hostile = ["sk-a-", "TOKEN", "token", "token:", "eyJaaaaaaaaaaaa-", "eyJaaaaaaaaaaaa.", "secret='", "Bearer ", "-----BEGIN ", "-----BEGIN PRIVATE KEY-----", "-----BEGIN PRIVATE KEY-----\n", "password=\"", "\"token\":\\\"", "Authorization", "\"Authorization:", "://a:", "--token ", "PASSWORD=", "--------", "a", "A_", " "].map((part) => part.repeat(200_000 / part.length));
    const start = performance.now();
    for (const line of hostile) { redactText(line); redactSource(line); }
    // Well under a second here. Without limits on the patterns it did not finish.
    expect(performance.now() - start).toBeLessThan(10_000);
  });

  it("keeps source code readable and line numbers right", () => {
    const code = [
      "interface Session { token: string; apiKey: ApiKey; secretName: 'primary' }",
      "const token = await getToken(user1);",
      'const tokenFile = "config/token1.json";',
      "password: z.string().min(12),"
    ].join("\n");
    expect(redactSource(code)).toEqual({ text: code, redactions: [] });
    expect(redactSource('const apiKey = "q8Zr41LmPw90xT";').text).toBe('const apiKey = "[REDACTED]";');
    const key = redactSource("a\n-----BEGIN PRIVATE KEY-----\nMII\nabc\n-----END PRIVATE KEY-----\nb").text;
    expect(key).not.toContain("MII");
    expect(key.split("\n")[5]).toBe("b");
  });

  describe("on every path that shows a file", () => {
    let root: string;
    beforeEach(async () => {
      root = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-redaction-"));
      await fs.writeFile(path.join(root, "config.ts"), `export const region = "eu";\nexport const key = "${GITHUB}";\n`);
    });
    afterEach(async () => { await fs.rm(root, { recursive: true, force: true }); });

    it("masks the value and says so", async () => {
      const outputs = [
        await readCommand("config.ts", {}, root), await readCommand("config.ts", { full: true }, root), await formatFile("config.ts", {}, root),
        await callMcpTool("soturail.read", { file: "config.ts" }, root), await callMcpTool("soturail.format", { file: "config.ts" }, root)
      ];
      for (const output of outputs) expect(output).not.toContain(GITHUB);
      expect(outputs[0]).toContain("1 probable secret masked");
      expect(await fs.readFile(path.join(root, "config.ts"), "utf8")).toContain(GITHUB);
    });
  });

  it("masks unquoted values in settings files and exported variables in any file", () => {
    expect(redactSource("db:\n  password: synthPW12\n  port: 5432\n", "config/app.yml").text).toBe("db:\n  password: [REDACTED]\n  port: 5432\n");
    expect(redactSource("Run `export DB_PASSWORD=synthPW12` first", "README.md").text).toBe("Run `export DB_PASSWORD=[REDACTED]` first");
    for (const [text, file] of [["token: Uint8Array;\npassword: string", "a.ts"], ["const KEY_TOKEN=process.env.KEY12345", "a.js"], ["password: ${{ secrets.DB1_PASSWORD }}\ntoken: optional", "ci.yml"]] as const) {
      expect(redactSource(text, file)).toEqual({ text, redactions: [] });
    }
  });

  // One case for each place that stores or prints text. The secret has no known prefix, so only the name gives it away.
  describe("on every output", () => {
    const SECRET = "synthPW1234";
    let root: string;
    beforeEach(async () => {
      root = await fs.mkdtemp(path.join(os.tmpdir(), "soturail-sinks-"));
      await fs.writeFile(path.join(root, "notes.md"), `deploy notes\nexport DB_PASSWORD=${SECRET}\n`);
      await fs.writeFile(path.join(root, "ROADMAP.md"), `clientSecret: ${SECRET}\n`);
    });
    afterEach(async () => { await fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
    const stored = async (directory: string): Promise<string> => {
      const names = (await fs.readdir(path.join(root, ".soturail", directory), { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile());
      return (await Promise.all(names.map((entry) => fs.readFile(path.join(entry.parentPath, entry.name), "utf8")))).join("\n");
    };

    it("run, expand, raw inspection and evidence", async () => {
      const result = await executeRunCommand(["node", "-e", `console.log(process.argv[1])`, `DB_PASSWORD=${SECRET}`, "npm test"], { summaryOnly: true }, root);
      expect(result.summary).toContain("DB_PASSWORD=[REDACTED]");
      const printed = vi.spyOn(process.stdout, "write").mockReturnValue(true);
      try {
        const program = new Command();
        registerExpandCommand(program);
        const from = vi.spyOn(process, "cwd").mockReturnValue(root);
        await program.parseAsync(["expand", result.rawId], { from: "user" });
        from.mockRestore();
        expect(printed.mock.calls.join("")).toContain("DB_PASSWORD=[REDACTED]");
      } finally {
        printed.mockRestore();
      }
      const { evidence } = await collectEvidence(root);
      const outputs = [(await inspectRaw(result.rawId, root)).redacted, await callMcpTool("soturail.expand", { raw_id: result.rawId }, root), JSON.stringify(evidence), await stored("evidence")];
      for (const output of outputs) {
        expect(output).toContain("[REDACTED]");
        expect(output).not.toContain(SECRET);
      }
    });

    it("memory, offloaded context, previews and MCP resources", async () => {
      expect(await rememberMemory(`deploy uses export DB_PASSWORD=${SECRET}`, {}, root)).toMatchObject({ privacy: "sensitive" });
      await captureMemoryFromFile("notes.md", {}, root);
      await addMemory(`export DB_PASSWORD=${SECRET}`, {}, root);
      await approveMemory((await proposeMemory(`clientSecret: ${SECRET}`, {}, root)).id, root);
      await offloadContext("notes.md", root);
      await runIndex(root);
      const outputs = [await stored("memory"), await stored("context"), JSON.stringify(await selectContext("notes", 5, root)), (await readMcpResource("soturail://roadmap", root)).text];
      for (const output of outputs) {
        expect(output).toContain("[REDACTED]");
        expect(output).not.toContain(SECRET);
      }
    });
  });
});
