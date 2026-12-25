#!/usr/bin/env node
import { realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { registerBenchCommand } from "./commands/bench.js";
import { registerBrainCommand } from "./commands/brain.js";
import { registerAgentsCommand } from "./commands/agents.js";
import { registerCapabilitiesCommand } from "./commands/capabilities.js";
import { registerCandidatesCommand } from "./commands/candidates.js";
import { registerContractCommand } from "./commands/contract.js";
import { registerDedupeCommand } from "./commands/dedupe.js";
import { registerDepsCommand } from "./commands/deps.js";
import { markDeprecatedCommands } from "./commands/deprecations.js";
import { registerDiagramCommand } from "./commands/diagram.js";
import { registerDoctorCommand } from "./commands/doctor.js";
import { registerEvalCommand } from "./commands/eval.js";
import { registerEvidenceCommand } from "./commands/evidence.js";
import { registerExpandCommand } from "./commands/expand.js";
import { registerFsCommand } from "./commands/fs.js";
import { registerFormatCommand } from "./commands/format.js";
import { registerFeatureCommand } from "./commands/feature.js";
import { registerHarnessCommand } from "./commands/harness.js";
import { registerHandoffCommand } from "./commands/handoff.js";
import { registerHooksCommand } from "./commands/hooks.js";
import { registerGovernanceCommand } from "./commands/governance.js";
import { registerIngestCommand } from "./commands/ingest.js";
import { registerIndexCommand } from "./commands/index.js";
import { registerKnowledgeCommand } from "./commands/knowledge.js";
import { registerInitCommand } from "./commands/init.js";
import { registerMemoryCommand } from "./commands/memory.js";
import { registerMcpCommand } from "./commands/mcp.js";
import { registerNativeCommand } from "./commands/native.js";
import { registerObsCommand } from "./commands/obs.js";
import { registerContextCommand } from "./commands/context.js";
import { registerDashboardCommand } from "./commands/dashboard.js";
import { registerReadCommand } from "./commands/read.js";
import { registerPolicyCommand } from "./commands/policy.js";
import { registerRawCommand } from "./commands/raw.js";
import { registerRunCommand } from "./commands/run.js";
import { registerReportCommand } from "./commands/report.js";
import { registerReverseCommand } from "./commands/reverse.js";
import { registerRulesCommand } from "./commands/rules.js";
import { registerSelfCommand } from "./commands/self.js";
import { registerSessionCommand } from "./commands/session.js";
import { registerSkillsCommand } from "./commands/skills.js";
import { registerSpecCommand } from "./commands/spec.js";
import { registerStatsCommand } from "./commands/stats.js";
import { registerTaskletCommand } from "./commands/tasklet.js";
import { registerStatusCommand } from "./commands/status.js";
import { registerReleaseCommand } from "./commands/release.js";
import { registerValidateCommand } from "./commands/validate.js";
import { registerWorkflowCommand } from "./commands/workflow.js";
import { SOTURAIL_VERSION } from "./core/version.js";

export function buildProgram(): Command {
  const program = new Command();
  program.enablePositionalOptions();
  program
    .name("soturail")
    .description("Local-first agent-native engineering control plane for AI-assisted software development.")
    .version(SOTURAIL_VERSION)
    .showHelpAfterError();

  registerInitCommand(program);
  registerAgentsCommand(program);
  registerBrainCommand(program);
  registerCapabilitiesCommand(program);
  registerCandidatesCommand(program);
  registerContractCommand(program);
  registerIndexCommand(program);
  registerReadCommand(program);
  registerRunCommand(program);
  registerBenchCommand(program);
  registerContextCommand(program);
  registerDashboardCommand(program);
  registerDedupeCommand(program);
  registerDepsCommand(program);
  registerDiagramCommand(program);
  registerEvalCommand(program);
  registerEvidenceCommand(program);
  registerExpandCommand(program);
  registerFsCommand(program);
  registerFormatCommand(program);
  registerFeatureCommand(program);
  registerHarnessCommand(program);
  registerHandoffCommand(program);
  registerHooksCommand(program);
  registerGovernanceCommand(program);
  registerIngestCommand(program);
  registerKnowledgeCommand(program);
  registerSpecCommand(program);
  registerMemoryCommand(program);
  registerMcpCommand(program);
  registerNativeCommand(program);
  registerObsCommand(program);
  registerPolicyCommand(program);
  registerRawCommand(program);
  registerReportCommand(program);
  registerRulesCommand(program);
  registerReverseCommand(program);
  registerReleaseCommand(program);
  registerSelfCommand(program);
  registerSessionCommand(program);
  registerSkillsCommand(program);
  registerStatusCommand(program);
  registerDoctorCommand(program);
  registerStatsCommand(program);
  registerTaskletCommand(program);
  registerValidateCommand(program);
  registerWorkflowCommand(program);
  markDeprecatedCommands(program);

  return program;
}

function canonicalEntrypointPath(inputPath: string): string {
  const resolved = path.resolve(inputPath);
  try {
    return path.normalize(realpathSync.native(resolved));
  } catch {
    try {
      return path.normalize(realpathSync(resolved));
    } catch {
      return path.normalize(resolved);
    }
  }
}

export function isCliEntrypoint(invokedPath: string | undefined, currentFile: string): boolean {
  if (!invokedPath) return false;
  const invoked = canonicalEntrypointPath(invokedPath);
  const current = canonicalEntrypointPath(currentFile);
  return process.platform === "win32" ? invoked.toLowerCase() === current.toLowerCase() : invoked === current;
}

const currentFile = fileURLToPath(import.meta.url);
if (isCliEntrypoint(process.argv[1], currentFile)) {
  buildProgram().parseAsync(process.argv).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`SotuRail error: ${message}\n`);
    process.exitCode = 1;
  });
}
