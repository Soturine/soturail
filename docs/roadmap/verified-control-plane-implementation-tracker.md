# Verified Control Plane Implementation Tracker

Operational source of truth for work after `v1.4.0`. Update code, tests and docs before changing an item to implemented.

The v1.6 starting state, heuristic/parser classification and checkpoint plan are recorded in the [v1.6.0 Semantic Migration Baseline](../audits/v1.6.0-semantic-migration-baseline.md); the module/gate/registry consolidation plan is the [v1.6.0 Refactor Map](../audits/v1.6.0-refactor-map.md).

## Legend

- `[ ]` not started
- `[~]` partial
- `[x]` implemented and covered by code, tests and docs
- `[!]` blocked
- `[>]` deliberately deferred / planned

The [reconciliation of 2026-12-24](../audits/2026-12-24-roadmap-reconciliation.md) gives the reasons for the v1.9 decisions below.

## Release / Milestone Matrix

| ID | Feature | Target | Status | Code | Tests | Docs | Dependencies / acceptance |
|---|---|---:|:---:|---|---|---|---|
| FND-001 | WorkspaceGuard | 1.5.0 | [x] | `src/core/workspace-guard.ts`; guarded read/MCP/knowledge/raw | workspace integrity | artifact model; threat model | Canonical and real paths remain inside allowed root; traversal, absolute, Windows and symlinks covered. |
| FND-002 | ArtifactRegistry / WorkspacePaths | 1.5.0 | [x] | `artifact-registry.ts`; config delegates canonical paths | workspace integrity | artifact model | Canonical paths cover artifacts, migrations, receipts, capabilities, outcomes and canonical `evals/`. |
| FND-003 | ArtifactStore / recovery | 1.5.0 | [x] | `artifact-store.ts`; critical writers delegated | workspace integrity | artifact model | Atomic JSON and concurrent-safe/recoverable JSONL tail behavior pass. |
| FND-004 | ArtifactEnvelope | 1.5.0 | [x] | `artifact-envelope.ts`; evidence integration | evidence/knowledge integrity | artifact model | Producer, fingerprint, lineage, freshness, dependencies, supersedes and digest are schema-bound. |
| FND-005 | WorkspaceFingerprint | 1.5.0 | [x] | `workspace-fingerprint.ts` | workspace + evidence integrity | artifact model | Repository, HEAD, dirty, lock/config/toolchain digests are reproducible and secret-free. |
| FND-006 | Migration framework | 1.6.x | [>] | schema boundaries only | compatibility fixtures retained | artifact model; roadmap | N-1 dry-run, backup, validation, atomic replace and rollback. Independent P1; must not block agent-native P0. **v1.9:** Starts when a format changes incompatibly. |
| INT-001 | Modern typed MCP | 1.5.0 | [x] | official SDK v2 server and zod schemas | MCP integrity + smoke | control-plane; security | Stable modern path plus tested legacy negotiation, small mapped surface. |
| INT-002 | Raw lifecycle and policy | 1.5.0 | [x] | raw store/lifecycle/CLI; MCP bypass removed | MCP + workspace integrity | security model; threat model | Redaction, sensitivity, fingerprint, retention, status/inspect/doctor/purge; no self-authorization. |
| INT-003 | Evidence workspace binding | 1.5.0 | [x] | `evidence-provenance.ts` | evidence/knowledge integrity | artifact model; contracts | One-byte workspace change makes prior verified evidence stale. |
| INT-004 | Knowledge collision/cleanup | 1.5.0 | [x] | guarded hashed topic IDs and cleanup | evidence/knowledge integrity | artifact model | Slug collisions remain unique; renamed/deleted source residue is removed. |
| RUN-001 | Run Manifest | 1.5.0 | [x] | `run-manifest.ts`; `run-workspace.ts` | governance contracts | control-plane | Manifest records workspace, epoch, inputs and explicit UNKNOWN/UNAVAILABLE states. |
| CAP-001 | Capability Registry v1 | 1.5.0 | [x] | `capability-registry.ts`; CLI + MCP mapping | governance + MCP contracts | control-plane | Canonical maturity, CLI/MCP, permission, side-effect and output metadata. |
| CAP-003 | Capability Descriptor v2 | 1.6.0 | [x] | `capability-descriptor.ts` projection over v1 + v2 extensions | descriptor schema + compatibility fixtures | agent-native architecture | Adds stable semantic keys, Skill surface, provider class, trust/freshness and locale-neutral metadata without breaking v1 consumers. |
| CAP-004 | Capability-to-Skill binding | 1.6.0 | [x] | `metadata.soturail-uses` validated; MCP tools derived from descriptor surfaces | skill/capability conformance fixtures | skill + agent-native architecture | One canonical capability may project to Skill/MCP/CLI/artifact surfaces without duplicate business logic. |
| CAP-002 | Capability security / epochs | 1.5.0 | [x] | phase-scoped registry digest/epoch | governance contracts | control-plane; governance | Side-effect/approval/security metadata is real and explicitly not a sandbox. |
| GOV-001 | GovernanceProvider / NativeMinimal | 1.5.0 | [x] | `governance.ts`; governance CLI | governance contracts | governance model | Offline provider evaluates/validates/health/capabilities and fails closed. |
| GOV-002 | AGT/ACS provider | 1.7+ | [>] | fail-closed boundary only | unavailable verdict contract | provider + governance docs | Optional integration after pinned API/license and conformance fixtures; not required for v1.6. **v1.9:** Upstream has no stable contract. |
| GOV-003 | Dual Gate | 1.5.0 | [x] | `evaluateDualGate` | allow/deny/not-ready combinations | governance + contracts | Only authority `allow` plus readiness `ready` permits progression. |
| GOV-004 | Execution Envelope | 1.5.0 | [x] | `execution-envelope.ts` | exact and mismatched digest cases | governance + contracts | Executed payload must equal evaluated digest; mismatch is NOT_ATTESTED. |
| CON-003 | Contract lifecycle (baseline vs verification, revisions, human receipts) | 1.6.0 | [x] | `contract-lifecycle.ts`; `contract revise|attest` | adversarial lifecycle suite | contracts and verification | Baseline is provenance; readiness on current evidence; foundation changes need revisions with lineage; caller flags never satisfy readiness. |
| CON-001 | Change Contract / readiness | 1.5.0 | [x] | `change-contract.ts`; contract CLI | governance contracts | contracts and verification | Risk, fidelity, evidence policy, checks and blockers are distinct deterministic fields. |
| CON-002 | Decision Graph | 1.6.x | [x] | pending | fact/decision/unknown fixtures | roadmap | Separate discovered facts from human decisions and unresolved questions. **v1.9:** Closed: no consumer. **Next:** Decisions, open questions and answers in the contract (`change-contract.ts`); an open question blocks readiness. No graph. |
| CTX-001 | Context Artifact / hard budget | 1.5.0 | [x] | `context-artifact.ts`; `context-pack.ts` | governance/context suites | context architecture | Byte/token budget, fingerprint, truncation and degradation are explicit and enforced. |
| CTX-002 | Context Spine / agent escalation | 1.6.x | [>] | pending | task/context quality fixtures | context architecture | Stable compact prefix plus agent-led escalation; source/provenance remain explicit. **v1.9:** Closed: packs already keep stable content first. |
| AUD-160 | v1.6 semantic migration baseline | 1.6.0 | [x] | audit only | probes recorded | v1.6 baseline audit | Heuristic/parser inventory classified; English dependencies, host hardcodes, CLI-only agent needs and Skill gaps documented. |
| DSC-001 | Capability/skill discovery surface | 1.6.0 | [x] | MCP `soturail.capabilities`, `soturail.skills.list` levels 1–3; CLI `capabilities describe`, `skills discover/describe` | MCP integrity + CLI JSON | agent-native architecture | List/describe capabilities and skills, trust/evidence requirements and provider availability as thin descriptor projections. |
| HST-001 | Host adapter registry | 1.6.0 | [x] | `host-adapters.ts`; 121 → 7 literal host branches | golden export fixtures | host compatibility | Per-host facts live in one registry; unknown hosts resolve to generic fallback with explicit limitations. |
| LEG-001 | Legacy removal / migration | 1.6.0 | [x] | approved-memory migration, alias/dead code removal, deprecations with v2.0 targets | legacy cleanup suite | legacy removal report | Remove obsolete implementation, migrate persisted state, deprecate public contracts with a removal target. |
| EVL-001 | Agent-skill eval fixtures | 1.6.0 | [x] | selection fixtures + satisfiability tests; agent-run scoring pending | trigger/non-trigger/composition/multilingual | Skill Rail | Deterministic assertions on selection, capability binding, evidence discipline and context bytes; model judges separate. **Next:** The agent-run half is QUA-001. |
| QUA-001 | Real-agent qualification harness | 1.7.0 | [x] | `benchmarks/agent-qualification/` (12 tasks, 3 arms, Claude Code + Codex, dogfood, rescore) | oracle negative/positive/mutant controls in CI | [v1.7 qualification baseline](../audits/v1.7.0-real-agent-qualification-baseline.md) | Same agent with/without SotuRail on 12 oracle-scored tasks; promotion criteria gate v1.7 scope. Closes the agent-run half of EVL-001. **v1.9:** 16 tasks, 5 arms, controls in CI. |
| SKL-001 | Portable SotuRail Core Skill | 1.6.0 | [x] | `skill-model.ts`, `skills/soturail-core/`, portable export | trigger/non-trigger + progressive disclosure | Skill Rail; agent-native architecture | Small `SKILL.md` teaches discover -> select -> act -> verify. |
| SKL-002 | Task Skill set | 1.6.0 | [x] | `skills/soturail-{change,debug,review,security,research,knowledge,release}` | change/debug/review/security/research/knowledge/release fixtures | Skill Rail | Start with a small measured catalog; avoid always-loaded skill bloat. |
| SKL-003 | Host Skill adapters + generic fallback | 1.6.0 | [x] | `skills export --layout portable --install`, projection markers | verified host layout/export fixtures | host compatibility; Skill Rail | Canonical skill projects to verified host-native layouts; unsupported hosts use generic portable fallback. |
| SKL-004 | Agent-led routing | 1.6.0 | [x] | keyword ranking labeled `heuristic-fallback`; agent-declared context routing | multilingual routing/eval | Skill Rail | Agent selection from skill metadata becomes primary; keyword scoring remains fallback/diagnostic only. |
| SEM-001 | Semantic Worker contract | 1.6.0 | [x] | `semantic-candidate.ts` schemas; `candidate-store.ts` MCP/CLI recording with workspace binding | structured candidate fixtures | agent-native architecture | Agent receives task/capabilities/constraints/schemas and returns candidate claims/impact/decisions/questions. |
| SEM-002 | Candidate/verified boundary | 1.6.0 | [x] | `SelfPromotionError`; evidence-backed readiness snapshot; candidates excluded from evidence | adversarial/self-award fixtures | contracts/evidence | Model/provider output cannot self-promote to verified/current/approved/ready. |
| I18N-001 | Language-neutral machine semantics | 1.6.0 | [x] | locale-independent IDs/enums; Unicode slugs, tokens and identifiers; no keyword tables | pt-BR/en/es/ja + mixed fixtures | agent-native architecture | IDs/enums/schemas are locale-independent; no English keyword authority. |
| I18N-002 | Preserve-source locale metadata | 1.6.0 | [x] | exact `*Original` text, derived translations, locale metadata, per-source digests | Unicode/source-preservation fixtures | artifact/context docs | Original source remains evidence; translations are derived views; Unicode paths supported. |
| STR-001 | StructuralProvider NativeLite | 1.7+ | [>] | heuristic index exists | gating benchmark pending (qualification found no structural need on small repos) | [qualification results](../audits/v1.7.0-real-agent-qualification-results.md) §6 | Objective symbol/freshness/impact facts; do not evolve into a stack/language-specific semantic-rule engine. **v1.9:** Closed for now: a perfect provider did not raise success on 83 and 204 files. |
| INT-005 | Local SQLite/FTS index | 1.7+ | [>] | JSON index remains canonical | provider/index tests | roadmap | Rebuildable cache only; deletion never destroys truth. **v1.9:** Closed: 0.3 s to search 20,000 records without an index. |
| KNW-001 | Knowledge drift / re-attestation | 1.6.x | [x] | fingerprint/hash freshness and cleanup shipped | one-byte/rename/delete pass | artifact/context docs | Full dependency propagation and explicit re-attestation remain. **v1.9:** Records and packs linked to a file become stale with it (`file-freshness.ts`). Propagation between records has no consumer. |
| DEP-001 | Dependency docs (`dependency.docs`) | next minor | [x] | `dependency-docs.ts`; `soturail deps docs` | dependency docs suite | provider architecture | Installed npm or Python version and shipped documents, offline. Online sources remain. **v1.9:** Installed version offline; an exact version from the registry with `deps fetch`. |
| MCP-SKL | MCP Skills extension (SEP-2640) | next minor | [x] | `mcp-server.ts` through the official SDK | stdio conformance in MCP integrity | Skill Rail | Bundled Skills served and read over stdio. Loading by a real host is not verified. **Next:** Claude Code 2.1.317 connects but does not support the extension; `soturail.skills.list` works there. |
| VER-001 | Evidence Receipts | next minor | [x] | `readiness-receipt.ts`; `contract verify --receipt`, `contract receipts` | contract lifecycle suite | contracts and verification | Receipt links contract revision, workspace, verdict and raw log digests. Envelope and outcome links wait for OUT-001. **Next:** Outcomes link to receipts. |
| OUT-001 | Outcome Ledger | 1.7+ | [x] | pending | pending | roadmap | Append-only accepted/rejected outcome tracking with provenance. **Next:** `contract-outcomes.ts`; `contract outcome`, `contract outcomes`. |
| RUN-002 | RuntimeProvider / Conductor | Later | [>] | pending | pending | roadmap | Optional approval-gated coordination; never required for the agent-native Skill surface. **v1.9:** Closed: hosts coordinate agents. |

## Historical roadmap coverage and release follow-up

[Historical Roadmap Reconciliation (2026-10-18)](../audits/historical-roadmap-reconciliation-2026-10-18.md) inventories 42 historical capability themes from v0.x, v1.0 and addendums. It is a discovery crosswalk; the operational status of v1.5+ control-plane work remains in the matrix above.

| ID | Subject | Status | Acceptance / next gate |
|---|---|:---:|---|
| HIST-001 | Historical roadmap crosswalk and scope | [x] | Historical plans classified without treating proposed commands as implemented |
| HIST-002 | Spec workflow expansion | [x] | `spec new|validate|task` exists; decide whether old spec check/plan adds value over Change Contracts **v1.9:** Closed: not extended; joining specs with contracts is a decision for the owner. **Next:** `contract create --spec` joins them. |
| HIST-003 | Design Rail / token lint + host export | [>] | Real repo use case, bounded design contract, tests/benchmark before implementation **v1.9:** Closed. |
| HIST-004 | Diagram render/diff/sync/from-repo | [>] | Prioritize only if external consumers need these beyond current diagram validation **v1.9:** Closed. |
| HIST-005 | Knowledge/Code Graph command surface | [>] | Gated behind structural benchmark and evidence-backed edge semantics **v1.9:** Closed. |
| HIST-006 | Agent-governed trace/ledger/improve loop | [>] | Explicit human approval, comparative oracle, immutable evidence and rollback **v1.9:** Closed. |
| HIST-007 | Complete data-dependency re-attestation | [x] | Extend existing freshness primitives; do not duplicate trust gates **v1.9:** See KNW-001. |
| HIST-008 | Release SBOM/install semantics | [x] | SBOM states that it covers the build lockfile and has unique references; the manifest records a dirty tree; artifacts of a tagged version cannot be rebuilt from another commit |
| HIST-009 | Native npm provenance / `gitHead` strategy | [x] | [Trusted publishing](https://docs.npmjs.com/trusted-publishers) needs npm 11.5.1+, `id-token: write` and a trusted publisher configured on npmjs.com; provenance is then automatic. A tag asks for the publication, the `npm` environment holds it for the owner, and `npm-publish.yml` publishes the signed bytes. v2.1.0 was the first, on 2026-12-25: same SHA-256 as the signed tarball, and the npm provenance names the commit and the workflow. |
| HIST-010 | Benchmark output retention | [x] | `harness/archive.mjs` packs, verifies and restores with redaction and checksums; a test rejects new per-run directories. Published runs stay in Git |
| HIST-011 | Agent efficiency/relevance | [x] | Real-agent tests completed as pilot, with skills, MCP and hooks arms; no promoted small-task correctness benefit **v1.9:** Measured on small and larger tasks: no gain in success. |
| HIST-012 | v1.6.1 publication/registry smoke | [x] | [Release notes](../releases/RELEASE_NOTES_v1.6.1.md): canonical npm bytes, 7-project smoke, GitHub provenance and tag identity |

Statuses use this tracker's legend; no item is promoted to `[x]` on doc intent alone.

## Checkpoint log (v1.6)

| Checkpoint | Commit | CI | Last-known-green |
|---|---|---|---|
| CI repair — vitest GHSA-82fw-gwwq-j7x9 | `0608744` | audit fixed; Windows red | `0ae5a51` |
| 0 — semantic migration baseline | `4a4f7dd` | red (Windows lock/timeouts, fixed in `76828dc`) | `0ae5a51` |
| CI repair — Windows lock contention/test budget | `76828dc` | green | `76828dc` |
| 1 — canonical contracts | `a1fabc2` | green | `a1fabc2` |
| Refactor map / simplification | `b2a3192` | green | `b2a3192` |
| 2 — portable core skill | `1949f39` | green | `1949f39` |
| 3 — task skill catalog | `848e686` | green | `848e686` |
| 4 — self-discovery | `deecbcc` | green | `deecbcc` |
| 5 — host adapter registry | `03470a4` | see CI | `deecbcc` |
| Legacy cleanup | `fd6cfc0` (CI fix), `4ff9283` | `fd6cfc0` green | `fd6cfc0` |
| 6 — semantic routing transition | `f390510` | green | `f390510` |
| 7 — multilingual / preserve-source | `7869bda` | green | `7869bda` |
| 8 — trust/evidence integration | `9b0925a` | green | `9b0925a` |
| 9 — docs / migration polish | `daca918` | green | `daca918` |
| Fingerprint fix | `f973981` (test only, red), `a3a9daa` (fix) | `a3a9daa` green | `a3a9daa` |
| 10A — contract lifecycle / trust hardening | `1192db6` | green (all jobs, first run) | `1192db6` |
| 10 — release qualification / v1.6.0 | release commit | full local gates passed on `1192db6`; release SHA requalified in CI before tagging | `1192db6` |

## Checkpoint log (v1.7 real-agent qualification)

| Checkpoint | Commit | CI | Last-known-green |
|---|---|---|---|
| 0 — baseline and inventory | `66175d3` | green | `66175d3` |
| 1 — comparison harness + oracle controls | `7f1cda6` | green | `7f1cda6` |
| 2 — dogfood of published 1.6.0 (5 projects) | `a843573` | green | `a843573` |
| 3 — fingerprint runtime-state fix | `e5f1c15` | Windows/Node 22 timeout flake (3 heavy tests at 60/120 s budget; next push green) | `a843573` |
| 3 — guard error, MCP host-native config | `3bb0499`, `becfc0a` | green (in `a843573`/`134657f`) | `a843573` |
| 3 — proportional skills | `e3a99e7` | green (in `7306686`) | `7306686` |
| host-failure classification, CODEX_HOME | `ac7a7a9` | see CI | `7306686` |
| 4 — results and StructuralProvider gate | see git log | see CI | `7306686` |
| pilots + false-not-ready metric + rescore | `134657f` | red: docs:check scanned recorded agent output; fixed in `ea38a86` | `a843573` |

The Windows timeouts seen here came from the product, not only the runner: records were appended one lock and flush at a time, and the package gates packed twice. Both are fixed; see the [2026-12-24 evolution ledger](../audits/2026-12-24-evolution-ledger.md).


## Foundation

The v1.5 foundation remains deterministic and local-first. Human-readable artifacts stay canonical where appropriate; optional indexes/providers must be rebuildable or replaceable.

## Agent-native semantics

v1.6 moves natural-language meaning to the capable agent instead of expanding hardcoded semantic heuristics. SotuRail supplies Skills, capability contracts, source context and output schemas, then verifies objective claims through evidence.

## Integrity

No caller-controlled path, skill instruction, provider output or raw-log argument may grant itself authority. Freshness binds evidence/artifacts to actual workspace state.

## Governance

Authority answers whether an actor may act. Readiness answers whether engineering evidence is sufficient. Both must pass. Skill metadata, provider output and model confidence are not a sandbox or approval.

## Context

Context remains budgeted and source-backed. Agent-led selection may choose candidates, but truncation, transformation, provider use and stale state must be visible.

## Structural intelligence

External graph/code-memory systems remain provider candidates. Syntax/structure facts can be deterministic. Business/project meaning belongs to the Semantic Worker unless backed by an explicit machine-readable source.

## Knowledge

Knowledge stays source-backed. Preserve original source language; translated/localized text is derived. Re-attestation prevents compiled summaries from becoming silent ground truth.

## Verification

Evidence records what ran and what was observed. A model saying "verified" does not make it verified.

## Runtime

Claude, Codex, Cursor, Gemini, Kimi-compatible/generic agents and future hosts are semantic/execution workers. SotuRail exposes portable capabilities without replacing them.

## Research traceability

External projects, standards, benchmarks and skill/runtime/provider inspirations are cataloged in [2026 External Research Master Index](../ecosystem/2026-external-research-master-index.md).
