# Roadmap Reconciliation — 2026-12-24

Every historical theme and every open item of the [tracker](../roadmap/verified-control-plane-implementation-tracker.md), checked against the code that becomes v1.9. It replaces the statuses in the [reconciliation of October](historical-roadmap-reconciliation-2026-10-18.md), which stays as history with the original commitments.

## Update of 2026-12-25

The owner asked for the partial and pending items to be finished. The tables below stay as they were written on 2026-12-24, apart from the removals; these rows replace theirs.

| ID | New status | What was done | Limits |
|---|---|---|---|
| H02 | Implemented | Free places go to files that the matched ones import. The 16 benchmark tasks give the check: does the list of 10 hold the files that the solution changes? | All of them in projects of up to 9 files; 4 of 6 on 83 files and 4 of 13 on 204. Not shown to help an agent. Frozen |
| H05 | Implemented | `format table` writes a list of records with the field names once and checks that nothing was lost | Not measured with agents |
| H12 | Implemented | A contract can be made from a spec (`contract create --spec`) and notices when it changes. Specs keep the prose, contracts the verification | The headings of the template are needed |
| H29 | Closed | The host sees its own cost and limits. SotuRail does not, so a warning from it would be a guess | — |
| H35, OUT-001 | Implemented | `contract outcome` and `contract outcomes`, linked to the receipt | A report by whoever writes it, never evidence |
| H36, CON-002 | Implemented | Decisions with reasons and open questions in the contract. An open question blocks readiness | A list, not a graph |
| MCP-SKL | Implemented, no host yet | Checked in Claude Code 2.1.317: it connects and uses the tools, but does not support the Skills extension | Codex, Cursor and Gemini were not checked |
| H09 | Implemented | The reminder of the hook was seen in a real Claude Code session, in print mode: it appeared once and the agent said that the change was not verified | One session |
| H42 | Implemented | A tag asks for the npm publication and the owner approves it on GitHub | v2.1.0 was published this way: same bytes as the signed tarball, with npm provenance |
| H34 | Deferred, as before | No stored format changed in an incompatible way, also not in this round, so there is nothing to migrate | — |

**Codex, measured again.** 12 small tasks, once with and once without the Skills of 2.0.0 ([report](../../benchmarks/agent-qualification/results/codex-2.0.0-20261225.report.md)): 11 of 12 solved in both cases, with the same task failed in both, and 123,524 tokens on average against 90,521. That is 1.36 times, where October had 2.2 to 2.6 times. The shorter instructions are the likely reason, but the Codex version changed too, and one run of each task does not separate the two.

Totals now: 28 implemented, 0 partial, 1 deferred, 3 removed, 1 partly removed and 9 closed.

Also done: Dependabot alerts are on, `agents install` adds a block and keeps the rest of the file, and commander, TypeScript and Vitest are on newer major versions.

**How to read it**

- *Consumer* is who uses the result today. "None seen" means that no recorded agent run and no other code depends on it. The benchmark tasks are not all the uses there are.
- *Evidence* is a test or a measurement. Tests show that it does what it says, not that it helps an agent. No item here has been shown to raise an agent's success.
- Used on real projects means tRPC, TanStack Query, a private project and this repository, on 2026-12-24.

## Historical themes

| ID | Theme | Status | Where | Consumer | Evidence | Limits, decision and what is left |
|---|---|---|---|---|---|---|
| H01 | Memory | Implemented | `memory-rail.ts`, `approved-memory.ts` | Context packs, MCP, status, Skills | `rails-correctness.test.ts`; used on real projects | Keep. Records linked to a file become stale when it changes; others cannot be checked. Search by words |
| H02 | Context selection and routing | Partial | `context-intelligence.ts` | None seen | Trust boundary suite | Ranking by words is a fallback; the agent chooses. No proof that it helps. Frozen |
| H03 | Role packs and budget | Implemented | `context-pack.ts` | Agent exports | Governance suite | Hosts have subagents of their own. Frozen |
| H04 | Offload and restore | Implemented | `context-intelligence.ts`, `excerpt.ts` | `run`, `expand` | Excerpt and redaction suites | Keep |
| H05 | Payload formats | Partial | `format-compare.ts` | None seen | Comparison tests | Not extended: nobody asked for `--format` |
| H06 | Strict JSON checks | Implemented | `json-validator.ts` | Ingest, MCP | Own tests | Keep |
| H07 | Runs | Implemented | `run.ts`, `raw-store.ts` | Contracts, evidence, status, workflow review | Trust boundary suite with hostile arguments | Keep; it is the base of all evidence |
| H08 | Agent document hygiene | Implemented | `agent-docs-hygiene.ts` | `agents lint` | Own tests | Keep |
| H09 | Hosts and hooks | Implemented | `host-adapters.ts`, `hooks/claude.cjs` | `agents install`, `hooks install` | Install safety and hook suites; 8 agent runs, no wrong block | The guard compares text. Its reminder was not seen in an interactive session |
| H10 | MCP | Implemented | `mcp-server.ts`, `mcp-tools.ts` | Hosts with MCP | MCP integrity, smoke | Skills extension not confirmed in a real host |
| H11 | Portable Skills | Implemented | `skills/`, `skill-model.ts` | Codex in every recorded task; Sonnet in 3 of 4 large ones; Haiku in none | Skill suites, benchmarks | Keep. Costs tokens; success is the same |
| H12 | Specs | Partial | `spec.ts` | Context packs | `rails-correctness.test.ts` | Overlaps Change Contracts. Not extended; joining the two is a decision for the owner |
| H13 | Design Rail | Closed | — | None | — | Out of scope: no consumer appeared |
| H14 | Diagram validation | Implemented | `diagram-validator.ts` | `workflow verify`, evidence pack | `rails-correctness.test.ts` | Checks declaration and brackets, not the whole syntax. Frozen |
| H15 | Diagram render and sync | Closed | — | None | — | Hosts and editors render Mermaid |
| H16 | Workflow | Implemented | `workflow-store.ts` | Evidence packs | `rails-correctness.test.ts`; used on real projects | Review gives a result only for checks and secrets; the rest is `not_checked` |
| H17 | Sessions, features and handoff | Implemented | `harness-lifecycle.ts` | Status, the next session | Same | Keep: holds facts that are not in the code. The two-session benchmark succeeded without it |
| H18 | Evidence and reports | Implemented | `evidence-provenance.ts`, `report-rail.ts` | Status, workflow review, contracts | Integrity and redaction suites | Masks known formats and named fields |
| H19 | Policy queue | Implemented | `policy-rail.ts` | Workflow verify | `rails-correctness.test.ts` | A record, not enforcement; hosts ask for permission themselves. Frozen |
| H20 | Dual gate and execution envelope | Implemented | `governance.ts`, `execution-envelope.ts` | Contract verify | Governance suite | No agent run needed the envelope. No CLI command calls it; only its tests do |
| H21 | Change Contracts | Implemented | `contract-lifecycle.ts` | `soturail-change` Skill, readiness receipts | Contract lifecycle suite | Keep; the core of the product |
| H22 | Reverse specification | Removed | None | None seen | Used on real projects: found nothing that is not in the code | Removed for 2.0 on 2026-12-25 |
| H23 | Project Brain | Removed | None | None seen | Same; it also recorded false facts | Removed for 2.0 on 2026-12-25. Memory with a linked file covers what was useful |
| H24 | Knowledge packs | Implemented | `knowledge-rail.ts` | `soturail-knowledge` Skill | `rails-correctness.test.ts` | Summaries are the first lines of each file. Frozen |
| H25 | Knowledge and code graph | Closed | — | None | See H37 | Would come only after H37 |
| H26 | Local evaluation datasets | Implemented | `agent-qa.ts` | This repository | Own tests | Says nothing about real agents |
| H27 | Real-agent qualification | Implemented | `benchmarks/agent-qualification/` | Decisions in this table | 16 tasks with positive, negative and mutant controls in CI | Synthetic repositories. Codex not measured since October |
| H28 | Tasklets | Removed | None | None seen | Nothing ran the templates | Removed for 2.0 on 2026-12-25. Skills and host commands replace them |
| H29 | Cost and resilience warnings | Partial | `governance.ts`, docs | None seen | Governance suite | No live limits; the host has them. Not extended |
| H30 | Native reducers | Implemented | `native/` | Only with `--native` | Native tests in CI | No measured need. Frozen |
| H31 | Reports, dashboard, observability | Partly removed | `report-rail.ts`, `dashboard-rail.ts` | Release check | Report suites | `obs` removed for 2.0 on 2026-12-25; reports and dashboard stay |
| H32 | Live trace viewer | Closed | — | None | — | Contrary to the scope |
| H33 | Semantic candidates | Implemented | `candidate-store.ts` | Skills, evidence | Candidate suites | A candidate never verifies itself |
| H34 | Migration between versions | Deferred | One migration with receipt, in `approved-memory.ts` | None | Legacy suite | No format changed incompatibly. Start when one does |
| H35 | Receipts and outcome ledger | Partial | `readiness-receipt.ts` | `contract receipts` | Contract lifecycle suite | Receipts done. Ledger: no consumer |
| H36 | Decision graph and knowledge drift | Partial | `file-freshness.ts` | Memory, knowledge, context | `rails-correctness.test.ts` | Drift done for files linked to records. A graph of decisions has no consumer |
| H37 | Structural provider | Closed for now | — | None | 12 runs on 83 and 204 files: a perfect answer in the prompt did not raise success (6/6 and 6/6) | It used a third fewer tokens before the cost of any provider. Open again if a stronger case appears |
| H38 | Dependency documents | Implemented | `dependency-docs*.ts`, `dependency-fetch.ts` | `soturail-change` Skill | Own suites with tampered and hostile packages | npm and Python. Does not check the declared range |
| H39 | Agent evolution loop | Closed | — | None | — | Reviewed experiments with the benchmark cover the need |
| H40 | Conductor | Closed | — | None | — | Hosts coordinate agents |
| H41 | Apps, gateway, desktop | Closed | — | None | — | Contrary to the scope |
| H42 | Release and provenance | Implemented | `release.ts`, workflows | Every release | Release suites; protected `main` and tags | npm provenance since v2.1.0 |

Totals: 23 implemented, 6 partial, 1 deferred, 3 removed, 1 partly removed and 8 closed.

## Open items of the tracker

| Item | Decision | Reason |
|---|---|---|
| SQLite/FTS index (INT-005) | Closed | With 20,000 memory records and 20,000 runs: search 0.3 s, status 0.4 s, `run` 0.4 s. An index would save nothing that a person notices |
| Context Spine (CTX-002) | Closed | Packs already keep stable content first, and no run read one |
| AGT/ACS provider (GOV-002) | Closed until there is a stable contract | AGT 5.0.0 comes with a long list of breaking changes and the ACS specification is 0.4 beta. The boundary stays and fails closed |
| ATIF export | Deferred | The second version is a draft |
| OKF | Not planned | No tool that SotuRail works with reads it |
| Decision Graph (CON-002) | Closed | See H36 |
| Outcome Ledger (OUT-001) | Deferred | Starts when somebody needs to know what happened after a verdict |
| Runtime provider (RUN-002) | Closed | See H40 |
| Assertiva and Derivanta | Not integrated | Independent Skills that run beside SotuRail. No task of this round needed a link |
| Context7 | Not integrated | A version that it has not indexed becomes the closest one; `deps fetch` returns the exact one or fails |
| Command filters like RTK | Not planned | [JetBrains](https://blog.jetbrains.com/ai/2026/07/rtk-claude-code-token-savings/) measured no saving. `run` is about keeping evidence, not saving tokens |
| Gate that blocks the end of a session | Not built | The hook already asks once for a check. In the larger tasks, 2 of 32 runs without the hooks and 0 of 8 with them left code that was not executed after the last edit, and both said so. A gate would have had nothing to stop |

## What only the owner can decide

1. Done on 2026-12-25: v1.8.1 and v1.9.0 are published, and npm marks every version up to 1.8.0 as deprecated.
2. Done on 2026-12-25: npm trusts the GitHub workflow, and v2.1.0 was published by it.
3. Done in v2.1.0: a Change Contract can be created from a spec.
4. Done on 2026-12-25: Dependabot alerts are on.
