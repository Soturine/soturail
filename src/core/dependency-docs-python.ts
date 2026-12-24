import type { DependencyDocument } from "./dependency-docs.js";
import { describeDocuments, listDirectory, publicUrl, readText, safeRange } from "./dependency-files.js";
import type { WorkspaceGuard } from "./workspace-guard.js";

// Python side of dependency-docs. Reads the project's own virtual environment and lockfiles as
// text. Python is never started, because that could run code from the environment.

export interface PythonPackageFacts {
  declared: string | null;
  locked: string | null;
  installed: string | null;
  documents: DependencyDocument[];
  omitted: number;
  upstream: { repository: string | null; homepage: string | null; registry: string | null; license: string | null };
  notes: string[];
  sameVersion: (wanted: string, installed: string) => boolean;
}

const PYTHON_NAME = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/i;
const MANIFESTS = ["pyproject.toml", "requirements.txt", "Pipfile", "setup.py", "setup.cfg"];
const TOML_LOCKS = ["uv.lock", "poetry.lock", "pdm.lock", "pylock.toml"];

export async function hasPythonManifest(guard: WorkspaceGuard, prefix: string): Promise<boolean> {
  for (const file of MANIFESTS) if (await readText(guard, `${prefix}${file}`) !== null) return true;
  return false;
}

export async function lookUpPythonPackage(name: string, guard: WorkspaceGuard, directories: string[], prefix: string): Promise<PythonPackageFacts> {
  if (name.length > 214 || !PYTHON_NAME.test(name)) throw new Error("Invalid Python package name.");
  const wanted = normalizeName(name);
  const notes: string[] = [];
  const declared = await declaredRequirement(guard, prefix, wanted);
  if (!declared) notes.push("Not declared in pyproject.toml or requirements.txt: a transitive dependency, declared elsewhere, or not a dependency.");
  const locked = await lockedVersion(guard, directories, wanted, notes);

  const environments = await sitePackages(guard, directories);
  if (!environments.length) notes.push("No .venv or venv in the project. An environment outside the repository is not read.");
  const matches: Array<{ site: string; info: string }> = [];
  for (const site of environments) {
    for (const entry of await listDirectory(guard, site)) {
      const dist = /^(.+?)-[^-]+\.dist-info$/i.exec(entry);
      if (dist?.[1] && normalizeName(dist[1]) === wanted) matches.push({ site, info: `${site}/${entry}` });
    }
  }
  const found = matches[0];
  if (matches.length > 1) notes.push(`${matches.length} installed copies found; the first one is reported.`);
  const raw = found ? await readText(guard, `${found.info}/METADATA`) : null;
  const metadata = raw === null ? null : parseMetadata(raw);
  const installed = metadata?.fields.get("version")?.[0] ?? null;
  if (!installed && environments.length) notes.push(found ? "The installed package has no readable METADATA." : "Not installed in the project's virtual environment.");
  if (metadata && !metadata.hasDescription) notes.push("The package ships no README in its METADATA.");

  const { documents, omitted } = found && metadata ? await describeDocuments(guard, prefix, await documentsOf(guard, found, metadata.hasDescription)) : { documents: [], omitted: 0 };
  const urls = new Map((metadata?.fields.get("project-url") ?? []).map((line) => {
    const comma = line.indexOf(",");
    return [line.slice(0, comma).trim().toLowerCase(), line.slice(comma + 1).trim()] as const;
  }));
  const repository = ["source", "source code", "repository", "code", "github"].map((key) => urls.get(key)).find(Boolean);
  const license = metadata?.fields.get("license-expression")?.[0] ?? metadata?.fields.get("license")?.[0] ?? null;
  return {
    declared,
    locked,
    installed,
    documents,
    omitted,
    upstream: {
      repository: publicUrl(repository),
      homepage: publicUrl(urls.get("homepage") ?? metadata?.fields.get("home-page")?.[0]),
      registry: installed ? `https://pypi.org/project/${encodeURIComponent(wanted)}/${encodeURIComponent(installed)}/` : null,
      // Some packages put the whole license text in this field.
      license: license && license.length <= 100 ? license : null
    },
    notes,
    sameVersion
  };
}

async function sitePackages(guard: WorkspaceGuard, directories: string[]): Promise<string[]> {
  for (const directory of directories) {
    for (const environment of [".venv", "venv"].map((name) => `${directory}${name}`)) {
      if (await readText(guard, `${environment}/pyvenv.cfg`) === null) continue;
      const windows = `${environment}/Lib/site-packages`;
      if ((await listDirectory(guard, windows)).length) return [windows];
      const versions = (await listDirectory(guard, `${environment}/lib`)).filter((entry) => /^python\d/.test(entry));
      return versions.map((version) => `${environment}/lib/${version}/site-packages`);
    }
  }
  return [];
}

/** METADATA holds the README after its headers. Stubs, or the source of a typed package, are the types. */
async function documentsOf(guard: WorkspaceGuard, found: { site: string; info: string }, hasDescription: boolean): Promise<Array<{ file: string; kind: DependencyDocument["kind"] }>> {
  const documents: Array<{ file: string; kind: DependencyDocument["kind"] }> = hasDescription ? [{ file: `${found.info}/METADATA`, kind: "readme" }] : [];
  const files = new Set((await readText(guard, `${found.info}/RECORD`) ?? "").split(/\r?\n/).map((line) => line.replace(/^"?(.*?)"?(?:,[^,]*){2}$/, "$1")));
  for (const file of files) {
    const module = /^([^/_][^/]*)\/__init__\.pyi?$/.exec(file)?.[1];
    if (module && (file.endsWith(".pyi") || (files.has(`${module}/py.typed`) && !files.has(`${module}/__init__.pyi`)))) documents.push({ file: `${found.site}/${file}`, kind: "types" });
  }
  return documents;
}

function parseMetadata(raw: string): { fields: Map<string, string[]>; hasDescription: boolean } {
  const normalized = raw.replace(/\r\n/g, "\n");
  const end = normalized.indexOf("\n\n");
  const fields = new Map<string, string[]>();
  for (const line of (end < 0 ? normalized : normalized.slice(0, end)).split("\n")) {
    const header = /^([A-Za-z-]+):\s*(.*)$/.exec(line);
    if (header?.[1] && header[2]) fields.set(header[1].toLowerCase(), [...fields.get(header[1].toLowerCase()) ?? [], header[2].trim()]);
  }
  return { fields, hasDescription: fields.has("description") || (end >= 0 && normalized.slice(end).trim() !== "") };
}

async function lockedVersion(guard: WorkspaceGuard, directories: string[], wanted: string, notes: string[]): Promise<string | null> {
  for (const directory of directories) {
    for (const file of TOML_LOCKS) {
      const raw = await readText(guard, `${directory}${file}`);
      if (raw !== null) return single(tomlLockVersions(raw, wanted), file, notes);
    }
    const pipenv = await readText(guard, `${directory}Pipfile.lock`);
    if (pipenv !== null) return single(pipenvVersions(pipenv, wanted), "Pipfile.lock", notes);
    const pinFiles: string[] = [];
    for (const file of ["requirements.txt", "constraints.txt"]) {
      const raw = await readText(guard, `${directory}${file}`);
      if (raw === null) continue;
      const pins = requirementLines(raw, wanted).flatMap((spec) => /^===?\s*([^\s,;*]+)$/.exec(spec)?.[1] ?? []);
      if (pins.length) return single(pins, file, notes);
      pinFiles.push(file);
    }
    if (pinFiles.length) {
      notes.push(`No exact version of this package in ${pinFiles.join(" or ")}.`);
      return null;
    }
  }
  notes.push("No lockfile found; the installed version may differ on another machine.");
  return null;
}

function single(versions: string[], file: string, notes: string[]): string | null {
  const unique = [...new Set(versions)];
  if (unique.length === 1) return unique[0] ?? null;
  notes.push(unique.length ? `${file} locks several versions of this package (${unique.join(", ")}); which one applies depends on the platform or Python version.` : `${file} has no entry for this package.`);
  return null;
}

function tomlLockVersions(raw: string, wanted: string): string[] {
  return raw.split(/^\[\[packages?\]\][ \t]*\r?$/m).slice(1).flatMap((block) => {
    // Subtables such as [package.dependencies] have "name" and "version" keys of their own.
    const head = block.split(/^\[/m)[0] ?? "";
    const name = /^name\s*=\s*["']([^"']+)["']/m.exec(head)?.[1];
    const version = /^version\s*=\s*["']([^"']+)["']/m.exec(head)?.[1];
    return name && version && normalizeName(name) === wanted ? [version] : [];
  });
}

function pipenvVersions(raw: string, wanted: string): string[] {
  try {
    const lock = JSON.parse(raw) as Record<string, Record<string, { version?: unknown }> | undefined>;
    return ["default", "develop"].flatMap((section) => Object.entries(lock[section] ?? {}).flatMap(([name, entry]) => normalizeName(name) === wanted && typeof entry?.version === "string" ? [entry.version.replace(/^==/, "")] : []));
  } catch {
    return [];
  }
}

async function declaredRequirement(guard: WorkspaceGuard, prefix: string, wanted: string): Promise<string | null> {
  const project = await readText(guard, `${prefix}pyproject.toml`);
  const requirements = await readText(guard, `${prefix}requirements.txt`);
  const spec = (project === null ? undefined : pyprojectRequirement(project, wanted)) ?? (requirements === null ? undefined : requirementLines(requirements, wanted)[0]);
  return spec === undefined ? null : safeRange(spec || "any version");
}

function pyprojectRequirement(raw: string, wanted: string): string | undefined {
  for (const table of raw.replace(/\r\n/g, "\n").split(/^(?=[ \t]*\[[^\n]*\][ \t]*(?:#[^\n]*)?$)/m)) {
    const header = /^[ \t]*\[([^\]\n]+)\]/.exec(table)?.[1]?.replace(/["'\s]/g, "") ?? "";
    // Only arrays of requirement strings. The same name can appear in keywords or tool settings.
    const strings = header === "project"
      ? /^dependencies\s*=\s*\[((?:[\s,]|#[^\n]*|"[^"\n]*"|'[^'\n]*')*)\]/m.exec(table)?.[1]
      : header === "project.optional-dependencies" || header === "dependency-groups" ? table.slice(table.indexOf("\n") + 1) : undefined;
    for (const literal of strings?.matchAll(/#[^\n]*|"([^"\n]*)"|'([^'\n]*)'/g) ?? []) {
      const requirement = parseRequirement(literal[1] ?? literal[2] ?? "");
      if (requirement?.name === wanted) return requirement.spec;
    }
    if (/^tool\.poetry\.(?:group\.[^.]+\.)?(?:dev-)?dependencies$/.test(header)) {
      for (const line of table.split("\n")) {
        const entry = /^\s*["']?([\w.-]+)["']?\s*=\s*(?:["']([^"']*)["']|\{(.*)\})/.exec(line);
        if (entry?.[1] && normalizeName(entry[1]) === wanted) return entry[2] ?? /\bversion\s*=\s*["']([^"']*)["']/.exec(entry[3] ?? "")?.[1] ?? "";
      }
    }
  }
  return undefined;
}

function requirementLines(raw: string, wanted: string): string[] {
  return raw.replace(/\\\r?\n/g, " ").split(/\r?\n/).flatMap((line) => {
    const requirement = parseRequirement(line.replace(/(?:^|\s)#.*$/, "").replace(/\s--hash=\S+/g, ""));
    return requirement?.name === wanted ? [requirement.spec] : [];
  });
}

/** PEP 508 "name[extras] spec ; marker" or "name @ url". */
function parseRequirement(line: string): { name: string; spec: string } | null {
  const match = /^\s*([A-Za-z0-9][\w.-]*)\s*(?:\[[^\]]*\])?\s*(.*)$/.exec(line);
  if (!match?.[1]) return null;
  const spec = (match[2] ?? "").replace(/\s*;.*$/, "").replace(/^\((.*)\)$/, "$1").trim();
  return { name: normalizeName(match[1]), spec };
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[-_.]+/g, "-");
}

/** PEP 440 for the cases locks contain: 1.0 is 1.0.0, and a pin without a local part accepts any (2.1 and 2.1+cu118). */
function sameVersion(wanted: string, installed: string): boolean {
  const normalize = (version: string) => version.toLowerCase().replace(/^v/, "").replace(/^(\d+(?:\.\d+)*?)(?:\.0)+(?=$|[^.\d])/, "$1");
  const target = wanted.includes("+") ? installed : installed.replace(/\+.*$/, "");
  return normalize(wanted) === normalize(target);
}
