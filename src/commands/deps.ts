import { Option, type Command } from "commander";
import { fetchDependencyDocs, parsePackageSpec, renderDependencyFetch } from "../core/dependency-fetch.js";
import { renderDependencyDocs, resolveDependencyDocs, type DependencyEcosystem } from "../core/dependency-docs.js";

export function registerDepsCommand(program: Command): void {
  const deps = program.command("deps").description("Facts about dependencies. Offline, except `deps fetch`.");
  deps.command("docs")
    .description("Show the version in use and the documents shipped with an installed npm or Python package.")
    .argument("<package>", "Package name")
    .option("--version <version>", "Exact version you expect; reports a mismatch when another one is installed")
    .addOption(new Option("--ecosystem <name>", "Default: npm when the project has a package.json, otherwise python").choices(["npm", "python"]))
    .option("--json", "Print JSON")
    .action(async (name: string, options: { version?: string; ecosystem?: DependencyEcosystem; json?: boolean }) => {
      const result = await resolveDependencyDocs(name, process.cwd(), { ...(options.version ? { version: options.version } : {}), ...(options.ecosystem ? { ecosystem: options.ecosystem } : {}) });
      process.stdout.write(options.json ? `${JSON.stringify(result, null, 2)}\n` : renderDependencyDocs(result));
      if (result.version.state !== "matched" && result.version.state !== "unlocked") process.exitCode = 1;
    });
  deps.command("fetch")
    .description("Download the documents of one exact version that is not installed, for example before an upgrade. Uses the network; installs and runs nothing.")
    .argument("<package@version>", "Package and exact version")
    .addOption(new Option("--ecosystem <name>", "Registry: npm or PyPI").choices(["npm", "python"]).default("npm"))
    .option("--json", "Print JSON")
    .action(async (spec: string, options: { ecosystem: DependencyEcosystem; json?: boolean }) => {
      const { name, version } = parsePackageSpec(spec);
      const result = await fetchDependencyDocs(name, version, options.ecosystem);
      process.stdout.write(options.json ? `${JSON.stringify(result, null, 2)}\n` : renderDependencyFetch(result));
    });
}
