import path from "node:path";
import { createInterface } from "node:readline/promises";
import type { Command } from "commander";
import { ArtifactRegistry } from "../core/artifact-registry.js";
import { artifactStore } from "../core/artifact-store.js";
import { ChangeContractSchema, createChangeContract, evaluateReadiness, type ChangeContract } from "../core/change-contract.js";
import { buildReadinessSnapshot, readContractFile, recordContractAttestation, reviseChangeContract, type AttestationKind } from "../core/contract-lifecycle.js";
import { OUTCOMES, readOutcomes, recordOutcome, summarizeOutcomes, type ContractOutcome } from "../core/contract-outcomes.js";
import { listReadinessReceipts, recordReadinessReceipt } from "../core/readiness-receipt.js";
import { readSpecSource } from "../core/spec-source.js";

const RISKS = ["low", "medium", "high", "critical"] as const;

const repeat = (value: string, previous: string[] = []): string[] => [...previous, value];

/** "text :: reason", as many parts as asked for. */
function parts(value: string, count: number, shape: string): string[] {
  const found = value.split("::").map((item) => item.trim());
  if (found.length !== count || found.some((item) => !item)) throw new Error(`Write it as "${shape}". Received: ${value}`);
  return found;
}

function nextId(prefix: string, used: string[]): string {
  return `${prefix}${Math.max(0, ...used.map((id) => Number(new RegExp(`^${prefix}(\\d+)$`).exec(id)?.[1] ?? 0))) + 1}`;
}

/** The decisions and open questions after `--decision`, `--question` and `--answer`. */
function deliberate(previous: Pick<ChangeContract, "decisions" | "openQuestions">, options: { decision?: string[]; question?: string[]; answer?: string[] }): { decisions: ChangeContract["decisions"]; openQuestions: NonNullable<ChangeContract["openQuestions"]> } {
  const decisions = [...previous.decisions];
  let openQuestions = [...previous.openQuestions ?? []];
  const asked = [...openQuestions.map((item) => item.id), ...decisions.flatMap((item) => item.answers ?? [])];
  const decide = (decision: string, rationale: string, answers?: string) => decisions.push({ id: nextId("d", decisions.map((item) => item.id)), decision, rationale, ...(answers ? { answers } : {}) });
  for (const value of options.decision ?? []) {
    const [decision, why] = parts(value, 2, "decision :: why");
    decide(decision!, why!);
  }
  for (const value of options.answer ?? []) {
    const [id, decision, why] = parts(value, 3, "question id :: decision :: why");
    if (!openQuestions.some((item) => item.id === id)) throw new Error(`No open question ${id}. Open: ${openQuestions.map((item) => item.id).join(", ") || "none"}.`);
    openQuestions = openQuestions.filter((item) => item.id !== id);
    decide(decision!, why!, id);
  }
  for (const question of options.question ?? []) {
    const id = nextId("q", asked);
    asked.push(id);
    openQuestions.push({ id, question });
  }
  return { decisions, openQuestions };
}

/** The first `--criterion-check` proves the first `--criterion`, and so on. */
function pairChecks(criteria: string[], checks: string[]): Record<string, string[]> {
  if (checks.length > criteria.length) throw new Error("There are more --criterion-check than --criterion. Give them in the same order: the first check proves the first criterion.");
  return Object.fromEntries(checks.map((check, index) => [criteria[index]!, [check]]));
}

const openQuestionLines = (contract: ChangeContract) => (contract.openQuestions ?? []).map((item) => `open question ${item.id}: ${item.question}\n`).join("");

export function registerContractCommand(program: Command): void {
  const contract = program.command("contract").description("Create, revise, attest and verify change contracts.");
  contract.command("create")
    .description("Create a change contract, by hand or from a spec.")
    .argument("<id>", "Stable contract id")
    .option("--spec <folder>", "Take title, intent and criteria from the spec.md of this folder and bind it by digest")
    .option("--title <title>", "Contract title (required without --spec)")
    .option("--intent <intent>", "Requested outcome (required without --spec)")
    .option("--criterion <criterion>", "Acceptance criterion; repeat for more (required without --spec)", repeat)
    .option("--risk <risk>", "low, medium, high or critical", "medium")
    .option("--check <command>", "Required verification command; repeat for more", repeat)
    .option("--criterion-check <command>", "Command whose current passing run proves the criterion in the same position; repeat for more", repeat)
    .option("--runtime-check <command...>", "Commands that provide runtime evidence")
    .option("--scope <paths...>", "Project-relative path prefixes the change may touch")
    .option("--source <paths...>", "Requirement/source files the contract is based on (bound by digest)")
    .option("--decision <text>", "A decision and its reason, as \"decision :: why\"; repeat for more", repeat)
    .option("--question <text>", "A question only a person can settle; blocks readiness until it is answered; repeat for more", repeat)
    .option("--human-approval", "Require human approval")
    .action(async (id: string, options: { spec?: string; title?: string; intent?: string; criterion?: string[]; risk: (typeof RISKS)[number]; check?: string[]; criterionCheck?: string[]; runtimeCheck?: string[]; scope?: string[]; source?: string[]; decision?: string[]; question?: string[]; humanApproval?: boolean }) => {
      if (!/^[a-zA-Z0-9._-]+$/.test(id)) throw new Error("Contract id may contain only letters, digits, dot, underscore and dash.");
      if (!RISKS.includes(options.risk)) throw new Error(`Risk must be one of: ${RISKS.join(", ")}.`);
      const spec = options.spec ? await readSpecSource(options.spec) : null;
      const title = options.title ?? spec?.title;
      const intent = options.intent ?? spec?.intent;
      const own = options.criterion ?? [];
      const acceptanceCriteria = [...new Set([...own, ...spec?.acceptanceCriteria ?? []])];
      const missing = [...(title ? [] : ["--title"]), ...(intent ? [] : ["--intent"]), ...(acceptanceCriteria.length ? [] : ["--criterion"])];
      if (!title || !intent || missing.length) throw new Error(`Missing ${missing.join(", ")}. Give them, or take them from a spec with --spec <folder>.`);
      const criteriaEvidence = { ...spec?.criteriaEvidence, ...pairChecks(own, options.criterionCheck ?? []) };
      const sources = [...new Set([...(spec ? [spec.source] : []), ...options.source ?? []])];
      const { decisions, openQuestions } = deliberate({ decisions: [] }, options);
      const created = await createChangeContract({
        id,
        title,
        intent,
        risk: options.risk,
        decisions,
        ...(openQuestions.length ? { openQuestions } : {}),
        acceptanceCriteria,
        requiredChecks: options.check ?? [],
        evidencePolicy: { runtimeEvidenceRequired: options.risk === "critical", independentReviewRequired: options.risk === "high" || options.risk === "critical", humanApprovalRequired: options.humanApproval === true },
        ...(Object.keys(criteriaEvidence).length ? { criteriaEvidence } : {}),
        ...(options.runtimeCheck?.length ? { runtimeChecks: options.runtimeCheck } : {}),
        ...(options.scope?.length ? { scope: options.scope } : {}),
        ...(sources.length ? { sources } : {})
      });
      const target = new ArtifactRegistry().resolve("contracts", `${id}.json`);
      await artifactStore.writeJson(target, created, ChangeContractSchema);
      process.stdout.write(`Change contract created: ${path.relative(process.cwd(), target)}\nbaseline: ${created.workspaceFingerprint}\n`);
      if (spec) process.stdout.write(`criteria: ${acceptanceCriteria.length}, with a check: ${Object.keys(criteriaEvidence).length}\n`);
      process.stdout.write(openQuestionLines(created));
    });

  contract.command("revise")
    .description("Create a new contract revision with lineage; the previous revision is never modified.")
    .argument("<file>", "Project-relative contract JSON to supersede")
    .requiredOption("--reason <reason>", "Why the foundation changed")
    .option("--spec <folder>", "Read intent and criteria from the spec.md of this folder again")
    .option("--intent <intent>", "New intent")
    .option("--criterion <criterion...>", "Replacement acceptance criteria")
    .option("--criterion-check <command>", "Command that proves the replacement criterion in the same position; repeat for more", repeat)
    .option("--check <command...>", "Replacement required checks")
    .option("--risk <risk>", "New risk")
    .option("--scope <paths...>", "Replacement scope")
    .option("--source <paths...>", "Replacement source files")
    .option("--decision <text>", "Add a decision, as \"decision :: why\"; repeat for more", repeat)
    .option("--question <text>", "Add an open question; repeat for more", repeat)
    .option("--answer <text>", "Close an open question, as \"question id :: decision :: why\"; repeat for more", repeat)
    .action(async (file: string, options: { reason: string; spec?: string; intent?: string; criterion?: string[]; criterionCheck?: string[]; check?: string[]; risk?: (typeof RISKS)[number]; scope?: string[]; source?: string[]; decision?: string[]; question?: string[]; answer?: string[] }) => {
      if (options.risk && !RISKS.includes(options.risk)) throw new Error(`Risk must be one of: ${RISKS.join(", ")}.`);
      const { contract: previous } = await readContractFile(file);
      const spec = options.spec ? await readSpecSource(options.spec) : null;
      const criteria = options.criterion ?? spec?.acceptanceCriteria;
      const evidence = { ...spec?.criteriaEvidence, ...pairChecks(criteria ?? previous.acceptanceCriteria, options.criterionCheck ?? []) };
      const kept = options.source ?? (previous.foundationSources ?? []).map((item) => item.path);
      const intent = options.intent ?? spec?.intent;
      const revised = await reviseChangeContract(previous, {
        ...deliberate(previous, options),
        ...(intent ? { intent } : {}),
        ...(criteria ? { acceptanceCriteria: criteria } : {}),
        ...(Object.keys(evidence).length ? { criteriaEvidence: evidence } : {}),
        ...(options.check ? { requiredChecks: options.check } : {}),
        ...(options.risk ? { risk: options.risk } : {}),
        ...(options.scope ? { scope: options.scope } : {}),
        ...(options.source || spec ? { sources: [...new Set([...kept, ...(spec ? [spec.source] : [])])] } : {})
      }, options.reason);
      process.stdout.write(`Contract revision ${revised.contract.revision} written: ${revised.path}\nsupersedes: ${revised.contract.supersedes?.path}\nbaseline: ${revised.contract.workspaceFingerprint}\n${openQuestionLines(revised.contract)}`);
    });

  contract.command("attest")
    .description("Record a human attestation receipt (interactive terminal only).")
    .argument("<file>", "Project-relative contract JSON")
    .requiredOption("--kind <kind>", "human-approval, independent-review or criterion")
    .requiredOption("--by <name>", "Name of the human attesting")
    .option("--criterion <criterion>", "Acceptance criterion being attested (with --kind criterion)")
    .action(async (file: string, options: { kind: string; by: string; criterion?: string }) => {
      if (!["human-approval", "independent-review", "criterion"].includes(options.kind)) throw new Error("Attestation kind must be human-approval, independent-review or criterion.");
      const { contract: parsed } = await readContractFile(file);
      const interactive = process.stdin.isTTY === true && process.stdout.isTTY === true;
      let confirmed: string | undefined;
      if (interactive) {
        const prompt = createInterface({ input: process.stdin, output: process.stdout });
        confirmed = (await prompt.question(`Attest ${options.kind} for contract "${parsed.id}" revision ${parsed.revision ?? 1} as ${options.by}. Type the contract id to confirm: `)).trim();
        prompt.close();
      }
      const result = await recordContractAttestation(parsed, { kind: options.kind as AttestationKind, by: options.by, ...(options.criterion ? { criterion: options.criterion } : {}) }, process.cwd(), { interactive, ...(confirmed !== undefined ? { confirmedContractId: confirmed } : {}) });
      process.stdout.write(`Attestation recorded: ${result.path}\nbound to workspace: ${result.receipt.workspaceFingerprint}\n`);
    });

  contract.command("verify")
    .argument("<file>", "Project-relative contract JSON")
    .option("--criterion-passed <criterion>", "Assertion only: must be backed by recorded evidence or a human attestation")
    .option("--check-passed <check>", "Assertion only: must be backed by a current recorded passing run")
    .option("--runtime-evidence", "Assertion only: must be backed by declared runtime checks")
    .option("--independent-review", "Assertion only: must be backed by an attestation receipt")
    .option("--human-approved", "Assertion only: must be backed by an attestation receipt")
    .option("--receipt", "Keep the verdict and its evidence digests as a receipt in .soturail/receipts/")
    .action(async (file: string, options: { criterionPassed?: string; checkPassed?: string; runtimeEvidence?: boolean; independentReview?: boolean; humanApproved?: boolean; receipt?: boolean }) => {
      const { contract: parsed } = await readContractFile(file);
      const snapshot = await buildReadinessSnapshot(parsed, process.cwd(), {
        criteria: options.criterionPassed ? [options.criterionPassed] : [],
        checks: options.checkPassed ? [options.checkPassed] : [],
        runtimeEvidence: options.runtimeEvidence === true,
        independentReview: options.independentReview === true,
        humanApproval: options.humanApproved === true
      });
      const verdict = evaluateReadiness(parsed, snapshot);
      const receipt = options.receipt ? (await recordReadinessReceipt(parsed, snapshot, verdict)).path : null;
      process.stdout.write(`${JSON.stringify({ ...verdict, integrity: snapshot.integrity, checkEvidence: snapshot.checkEvidence, satisfiedBy: snapshot.satisfiedBy, assertions: snapshot.assertions, ...(receipt ? { receipt } : {}) }, null, 2)}\n`);
      if (verdict.verdict !== "ready") process.exitCode = 1;
    });

  contract.command("receipts")
    .description("List a contract's readiness receipts, each re-checked against the current workspace and logs.")
    .argument("<file>", "Project-relative contract JSON")
    .option("--json", "Print JSON")
    .action(async (file: string, options: { json?: boolean }) => {
      const views = await listReadinessReceipts((await readContractFile(file)).contract);
      if (options.json) process.stdout.write(`${JSON.stringify({ schemaVersion: "soturail.readiness-receipt.list.v1", receipts: views }, null, 2)}\n`);
      else process.stdout.write(views.length === 0 ? "No readiness receipts.\n" : `${views.map((view) => [`- [${view.status}] ${view.receipt?.verdict ?? "unknown"} ${view.path}`, ...view.reasons.map((item) => `  ${item}`)].join("\n")).join("\n")}\n`);
    });

  contract.command("outcome")
    .description("Report what happened to a change after its verdict. It never changes the verdict.")
    .argument("<file>", "Project-relative contract JSON")
    .requiredOption("--result <result>", OUTCOMES.join(", "))
    .requiredOption("--by <name>", "Who reports it")
    .option("--note <text>", "What happened")
    .action(async (file: string, options: { result: string; by: string; note?: string }) => {
      if (!OUTCOMES.includes(options.result as ContractOutcome["result"])) throw new Error(`Result must be one of: ${OUTCOMES.join(", ")}.`);
      const { outcome, path: ledger } = await recordOutcome((await readContractFile(file)).contract, { result: options.result as ContractOutcome["result"], by: options.by, ...(options.note ? { note: options.note } : {}) });
      process.stdout.write(`Outcome recorded: ${outcome.result} for ${outcome.contract.id} r${outcome.contract.revision}, verdict ${outcome.receipt?.verdict ?? "without a receipt"}\nledger: ${ledger}\n`);
    });

  contract.command("outcomes")
    .description("List reported outcomes and how the changes with each verdict ended.")
    .option("--contract <id>", "Only this contract")
    .option("--json", "Print JSON")
    .action(async (options: { contract?: string; json?: boolean }) => {
      const { records, problem } = await readOutcomes();
      const selected = options.contract ? records.filter((item) => item.contract.id === options.contract) : records;
      const summary = summarizeOutcomes(selected);
      if (options.json) process.stdout.write(`${JSON.stringify({ schemaVersion: "soturail.contract-outcome.list.v1", problem, summary, outcomes: selected }, null, 2)}\n`);
      else process.stdout.write(`${[
        ...(selected.length ? [] : ["No outcomes recorded."]),
        ...selected.map((item) => `- ${item.recordedAt.slice(0, 10)} ${item.contract.id} r${item.contract.revision}: ${item.result} (verdict: ${item.receipt?.verdict ?? "no receipt"}, by ${item.by})${item.note ? ` ${item.note}` : ""}`),
        ...summary.map((group) => `${group.verdict}: ${group.total} (${Object.entries(group.results).map(([name, count]) => `${name} ${count}`).join(", ")})`),
        ...(problem ? [`PROBLEM: ${problem} Later records are not shown.`] : [])
      ].join("\n")}\n`);
      if (problem) process.exitCode = 1;
    });
}
