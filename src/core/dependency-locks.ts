// Versions of one npm package in pnpm, Yarn and Bun lockfiles. Reads only the lines it needs, so no
// YAML parser is required. Several answers mean that the lockfile alone does not decide.

export interface LockQuery {
  name: string;
  /** The project's own name and its path relative to the lockfile ("." for the same directory). */
  projectName: string | null;
  importer: string;
  declared: string | null;
}

export const OTHER_LOCKFILES: Record<string, (raw: string, query: LockQuery) => string[]> = {
  "pnpm-lock.yaml": pnpmVersions,
  "yarn.lock": yarnVersions,
  "bun.lock": bunVersions
};

function pnpmVersions(raw: string, { name, importer }: LockQuery): string[] {
  let section = "";
  let project = "";
  let dependency = "";
  const packages: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const key = /^( *)(?:'([^']+)'|"([^"]+)"|([^\s'"#][^:]*(?::[^\s:][^:]*)*)):(?:\s+(.*))?$/.exec(line);
    if (!key) continue;
    const indent = key[1]?.length ?? 0;
    const label = key[2] ?? key[3] ?? key[4] ?? "";
    if (indent === 0) section = label;
    else if (section === "importers") {
      if (indent === 2) project = label;
      else if (indent === 6) dependency = label;
      // A dependency on another workspace package has "link:../lib" here.
      else if (indent === 8 && label === "version" && project === importer && dependency === name) return exact(key[5]);
    } else if (section === "packages" && indent === 2) {
      const id = label.replace(/^\//, "");
      if (id.startsWith(`${name}@`) || id.startsWith(`${name}/`)) packages.push(...exact(id.slice(name.length + 1)));
    }
  }
  return packages;
}

function yarnVersions(raw: string, { name, declared }: LockQuery): string[] {
  const found: string[] = [];
  for (const block of raw.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const header = /^([^\s#].*):$/m.exec(block)?.[1];
    const specs = header?.replace(/"/g, "").split(/,\s*/).filter((spec) => spec.startsWith(`${name}@`)) ?? [];
    const version = specs.length ? exact(/^ {2}version:? (.+)$/m.exec(block)?.[1]) : [];
    if (declared && (specs.includes(`${name}@${declared}`) || specs.includes(`${name}@npm:${declared}`))) return version;
    found.push(...version);
  }
  return found;
}

function bunVersions(raw: string, { name, projectName }: LockQuery): string[] {
  const entries = new Map([...raw.matchAll(/^[ \t]*"([^"\s]+)": \["([^"\s]+)"/gm)].map((match) => [match[1], match[2]] as const));
  // A workspace package that needs another version than the root has an entry of its own.
  const id = entries.get(`${projectName}/${name}`) ?? entries.get(name);
  return id?.startsWith(`${name}@`) ? exact(id.slice(name.length + 1)) : [];
}

/** A plain version without quotes and pnpm peer suffixes; nothing for links, files, URLs and workspace packages. */
function exact(value: string | undefined): string[] {
  const version = value?.trim().replace(/^["']|["']$/g, "").replace(/[(_].*$/, "") ?? "";
  return /^\d+\.\d+\.\d+/.test(version) && !version.endsWith("-use.local") ? [version] : [];
}
