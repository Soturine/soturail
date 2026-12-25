import type { Command } from "commander";
import { describeSkill, loadSkillCatalog, skillCatalogSummary } from "../core/skill-model.js";
import { createProjectSkill, exportPortableSkills, migrateLegacySkill } from "../core/skill-exporter.js";
import { routeSkill, suggestSkills } from "../core/skill-routing.js";

export function registerSkillsCommand(program: Command): void {
  const skills = program.command("skills").description("Create, validate, export and route portable Agent Skills.");

  skills
    .command("init")
    .description("Create a portable Skill in .agents/skills/<name>/SKILL.md.")
    .argument("<name>", "Skill name")
    .action(async (name: string) => {
      const skill = await createProjectSkill(name);
      process.stdout.write(`Skill created: ${skill.name}\n${skill.path}\n`);
    });

  skills.command("discover").alias("list").description("List bundled and project Skills, and v1.5 packs.").option("--json", "Print JSON").action(async (options: { json?: boolean }) => {
    const catalog = await skillCatalogSummary();
    if (options.json) process.stdout.write(`${JSON.stringify(catalog, null, 2)}\n`);
    else process.stdout.write(["SotuRail skills", ...catalog.skills.map((item) => `- ${item.name} [${item.source}]: ${item.description}`), ...catalog.issues.map((item) => `! ${item.severity} ${item.skill} ${item.code}: ${item.message}`), ""].join("\n"));
    if (catalog.issues.some((item) => item.severity === "error")) process.exitCode = 1;
  });

  skills.command("describe").description("Load one skill (level 2) or one of its resources (level 3).").argument("<name>", "Skill name").option("--resource <path>", "references/, scripts/ or assets/ file").option("--json", "Print JSON").action(async (name: string, options: { resource?: string; json?: boolean }) => {
    const result = await describeSkill(name, process.cwd(), options.resource);
    if (options.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    else if (result.level === 3) process.stdout.write(result.content);
    else process.stdout.write([`${result.name} [${result.source}]`, `uses: ${result.uses.join(" ")}`, `approval_required: ${result.requirements.approvalRequired.join(" ") || "none"}`, `unavailable: ${result.requirements.unavailable.join(" ") || "none"}`, `resources: ${result.resources.join(" ") || "none"}`, "", result.instructions, ""].join("\n"));
  });

  skills.command("validate").description("Check every Skill for structure, unknown capabilities and unsafe content.").action(async () => {
    const { skills: found, issues } = await loadSkillCatalog();
    const failed = issues.some((item) => item.severity === "error");
    process.stdout.write([`Skill validation: ${failed ? "failed" : "passed"}`, `skills_count: ${found.length}`, ...issues.map((item) => `- ${item.severity.toUpperCase()} ${item.skill} ${item.code}: ${item.message}`), ""].join("\n"));
    if (failed) process.exitCode = 1;
  });

  skills
    .command("suggest")
    .description("Suggest relevant local skills for a task query.")
    .requiredOption("--query <query>", "Task query")
    .action(async (options: { query: string }) => {
      process.stdout.write(await suggestSkills(options.query));
    });

  skills
    .command("route")
    .description("Pair a task with a skill, context expert, role pack and policy checks.")
    .requiredOption("--task <task>", "Task description")
    .action(async (options: { task: string }) => {
      process.stdout.write(await routeSkill(options.task));
    });

  skills
    .command("export")
    .description("Write every valid Skill in the format and directory of a host.")
    .requiredOption("--target <target>", "host adapter id (claude, codex, cursor, gemini, generic, ...); unknown hosts use generic")
    .option("--layout <layout>", "Only portable (Agent Skills directories); kept for scripts that pass it", "portable")
    .option("--install", "Write into the host's native project skills directory")
    .option("--out <dir>", "Project-relative output directory")
    .option("--json", "Print JSON")
    .action(async (options: { target: string; layout: string; install?: boolean; out?: string; json?: boolean }) => {
      if (options.layout !== "portable") throw new Error("Only --layout portable exists since 2.0. Copy a v1.5 pack with soturail skills migrate <name>.");
      const result = await exportPortableSkills(process.cwd(), { host: options.target, install: options.install === true, ...(options.out ? { outDir: options.out } : {}) });
      if (options.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      else process.stdout.write([
        `Exported ${result.skills.length} portable skill(s) for ${result.host.id} (${result.host.verification}) to ${result.outDir}`,
        ...result.host.limitations.map((item) => `note: ${item}`),
        ...result.skills.map((item) => `- ${item.name} (${item.source}, ${item.files.length} files)`),
        ...result.skipped.map((item) => `- skipped ${item.name}: ${item.reason}`),
        ""
      ].join("\n"));
      if (result.skipped.length) process.exitCode = 1;
    });

  skills.command("migrate").description("Copy a v1.5 skill pack into a portable .agents/skills/<name>/ skill without modifying the pack.").argument("<name>", "v1.5 skill id").option("--json", "Print JSON").action(async (name: string, options: { json?: boolean }) => {
    const result = await migrateLegacySkill(name);
    if (options.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    else process.stdout.write([`Migrated ${result.name} -> ${result.target}`, ...result.files.map((file) => `- ${file}`), "The v1.5 pack is unchanged and now reported as legacy_superseded; remove it after review.", ""].join("\n"));
  });
}
