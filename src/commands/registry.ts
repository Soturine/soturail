import type { Command } from "commander";

type Register = (program: Command) => void;

/**
 * Every top-level command, in the order of the help. Each module is imported only when its command
 * runs: loading all of them took about 0.7 s, on every call.
 */
export const COMMANDS: Record<string, () => Promise<Register>> = {
  init: async () => (await import("./init.js")).registerInitCommand,
  agents: async () => (await import("./agents.js")).registerAgentsCommand,
  brain: async () => (await import("./brain.js")).registerBrainCommand,
  capabilities: async () => (await import("./capabilities.js")).registerCapabilitiesCommand,
  candidates: async () => (await import("./candidates.js")).registerCandidatesCommand,
  contract: async () => (await import("./contract.js")).registerContractCommand,
  index: async () => (await import("./index.js")).registerIndexCommand,
  read: async () => (await import("./read.js")).registerReadCommand,
  run: async () => (await import("./run.js")).registerRunCommand,
  bench: async () => (await import("./bench.js")).registerBenchCommand,
  context: async () => (await import("./context.js")).registerContextCommand,
  dashboard: async () => (await import("./dashboard.js")).registerDashboardCommand,
  dedupe: async () => (await import("./dedupe.js")).registerDedupeCommand,
  deps: async () => (await import("./deps.js")).registerDepsCommand,
  diagram: async () => (await import("./diagram.js")).registerDiagramCommand,
  eval: async () => (await import("./eval.js")).registerEvalCommand,
  evidence: async () => (await import("./evidence.js")).registerEvidenceCommand,
  expand: async () => (await import("./expand.js")).registerExpandCommand,
  fs: async () => (await import("./fs.js")).registerFsCommand,
  format: async () => (await import("./format.js")).registerFormatCommand,
  feature: async () => (await import("./feature.js")).registerFeatureCommand,
  harness: async () => (await import("./harness.js")).registerHarnessCommand,
  handoff: async () => (await import("./handoff.js")).registerHandoffCommand,
  hooks: async () => (await import("./hooks.js")).registerHooksCommand,
  governance: async () => (await import("./governance.js")).registerGovernanceCommand,
  ingest: async () => (await import("./ingest.js")).registerIngestCommand,
  knowledge: async () => (await import("./knowledge.js")).registerKnowledgeCommand,
  spec: async () => (await import("./spec.js")).registerSpecCommand,
  memory: async () => (await import("./memory.js")).registerMemoryCommand,
  mcp: async () => (await import("./mcp.js")).registerMcpCommand,
  native: async () => (await import("./native.js")).registerNativeCommand,
  obs: async () => (await import("./obs.js")).registerObsCommand,
  policy: async () => (await import("./policy.js")).registerPolicyCommand,
  raw: async () => (await import("./raw.js")).registerRawCommand,
  report: async () => (await import("./report.js")).registerReportCommand,
  rules: async () => (await import("./rules.js")).registerRulesCommand,
  reverse: async () => (await import("./reverse.js")).registerReverseCommand,
  release: async () => (await import("./release.js")).registerReleaseCommand,
  self: async () => (await import("./self.js")).registerSelfCommand,
  session: async () => (await import("./session.js")).registerSessionCommand,
  skills: async () => (await import("./skills.js")).registerSkillsCommand,
  status: async () => (await import("./status.js")).registerStatusCommand,
  doctor: async () => (await import("./doctor.js")).registerDoctorCommand,
  stats: async () => (await import("./stats.js")).registerStatsCommand,
  tasklet: async () => (await import("./tasklet.js")).registerTaskletCommand,
  validate: async () => (await import("./validate.js")).registerValidateCommand,
  workflow: async () => (await import("./workflow.js")).registerWorkflowCommand
};
