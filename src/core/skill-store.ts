import { promises as fs } from "node:fs";
import path from "node:path";
import { getWorkspacePaths } from "./config.js";
import { parseSkillYaml, SkillMetadataSchema, type SkillRecord } from "./skill-schema.js";

/** v1.5 packs in .soturail/skills. They are only read, for `skills migrate` and the catalog; new Skills are portable. */
export async function readSkills(root = process.cwd()): Promise<SkillRecord[]> {
  const paths = getWorkspacePaths(root);
  let entries: string[] = [];
  try {
    entries = await fs.readdir(paths.skillsDir);
  } catch {
    return [];
  }
  const skills: SkillRecord[] = [];
  for (const entry of entries) {
    const dir = path.join(paths.skillsDir, entry);
    const stat = await fs.stat(dir).catch(() => null);
    if (!stat?.isDirectory()) continue;
    const yaml = await fs.readFile(path.join(dir, "skill.yml"), "utf8").catch(() => "");
    const markdown = await fs.readFile(path.join(dir, "SKILL.md"), "utf8").catch(() => "");
    const parsed = parseSkillYaml(yaml);
    const result = SkillMetadataSchema.safeParse(parsed);
    if (result.success) {
      skills.push({ metadata: result.data, markdown, dir });
    } else {
      skills.push({
        metadata: {
          id: entry,
          name: entry,
          description: "Invalid skill metadata",
          version: "0.0.0",
          author: "unknown",
          risk_level: "high",
          targets: ["generic"],
          allowed_tools: [],
          forbidden_patterns: [],
          requires_human_approval: [],
          created_at: "invalid",
          content_hash: "0".repeat(64)
        },
        markdown,
        dir
      });
    }
  }
  return skills.sort((left, right) => left.metadata.id.localeCompare(right.metadata.id));
}
