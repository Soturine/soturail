import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { formatFile } from "../src/commands/format.js";
import { readCommand } from "../src/commands/read.js";
import { callMcpTool } from "../src/core/mcp-tools.js";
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

  it("leaves command names that only mention a secret unchanged", () => {
    for (const command of ["npm run secret:scan", "npm run token:refresh -- --all", "git commit -m 'rotate token'"]) expect(redactText(command)).toEqual({ text: command, redactions: [] });
  });

  it("stays fast on very long lines", () => {
    const hostile = ["sk-a-", "TOKEN", "token", "token:", "eyJaaaaaaaaaaaa-", "eyJaaaaaaaaaaaa.", "secret='", "Bearer ", "-----BEGIN ", "a", "A_", " "].map((part) => part.repeat(200_000 / part.length));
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
});
