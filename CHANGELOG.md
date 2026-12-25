# Changelog

All notable changes to SotuRail are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses semantic versioning before npm publication.

## [Unreleased]

### Changed

- New symbol and logotype: a fox whose body is the letter S and a railway line. It is in the README, on the website and in `docs/assets/`, with versions for light and dark backgrounds.
- Website: a train waits at the signal and leaves when the check passes, a ticket fills in as the page scrolls through the five stops, and the terminal scenes play when they open. Everything stays still for readers who prefer reduced motion.

## [2.1.0] - 2026-12-25

See `docs/releases/RELEASE_NOTES_v2.1.0.md`.

### Added

- `contract create --spec <folder>` makes the contract from a written spec and binds the file, so a later change to the spec asks for a revision. `spec status` shows the contract of each spec.
- `contract create` accepts several `--criterion`, `--check` and `--criterion-check`, and records decisions (`--decision`) and open questions (`--question`). A contract with an open question is not ready. `contract revise --answer` closes one.
- `contract outcome` and `contract outcomes` record what happened after a verdict: accepted, rejected, reverted or incident. They never change a verdict.
- `format table` prints a JSON list of records with the field names once. It checks that nothing was lost.
- A version tag now asks for the npm publication by itself, and the owner approves it on GitHub.

### Changed

- `agents install` adds a marked block to `AGENTS.md`, `CLAUDE.md` or `GEMINI.md` and leaves the rest of the file alone. Before, it replaced the whole file. `agents uninstall` removes the block and keeps later edits.
- `context select` fills free places with files that the matched ones import. In the benchmark tasks with up to 9 files it now lists every file that the solution changes; before, it missed some. On 83 and 204 files the result is the same as before: 4 of 6 and 4 of 13.
- commander 14, TypeScript 7 and Vitest 5.

### Fixed

- `contract revise` with new criteria no longer keeps the checks of criteria that are gone.

## [2.0.0] - 2026-12-25

See `docs/releases/RELEASE_NOTES_v2.0.0.md`. The [migration guide](docs/getting-started/migration-v2.md) lists what to use instead of each removed command.

### Changed

- Commands start faster, because each run loads only the command that it needs. On Windows, median of 7 runs against 1.9.0: `--version` 783 to 92 ms, `read` 860 to 288 ms, `memory list` 1339 to 575 ms, `run` 1791 to 979 ms, `status --agent` 2319 to 1153 ms.
- `skills init` creates a portable Skill in `.agents/skills/<name>/SKILL.md` instead of a v1.5 pack. `skills validate` checks every Skill in the project, and `skills list` is the same as `skills discover`.

### Removed

- `soturail brain`, `obs`, `reverse` and `tasklet`, `rules from-brain`, and the `brain` suites of `eval` and `bench`. A removed command stops with an error that says what to use. No file under `.soturail/` is deleted.
- `skills template`, `lint`, `eval`, `report`, `build`, `fold-in`, `pack` and `skills export --layout flat`. v1.5 packs are still read, and `skills migrate` still converts them.
- The host ID `gemini-legacy`. Use `gemini`.
- The `brain` fields of `status --json` and reports, and the MCP resources `soturail://brain/status` and `soturail://observability/timeline`.

### Fixed

- `bench run --engine` no longer leaves test memory, workflows and exports in your project.

## [1.9.0] - 2026-12-24

See `docs/releases/RELEASE_NOTES_v1.9.0.md`.

### Added

- `soturail deps fetch <package@version>` downloads the README, changelog and type declarations of one exact npm or PyPI version, to study an upgrade before installing it. It installs and runs nothing. `deps docs` stays offline.

### Changed

- `status`, reports and the instructions that `agents install` writes are about your project. `status --agent` shows which recorded checks still hold for the current files, the active work, the last handoff and stale memory. In every project but SotuRail's own it used to say that release readiness had failed and to suggest eval, benchmark and brain commands, which are only about SotuRail. Install the agent instructions again to replace the old ones.
- `workflow review` gives a result only where it has evidence. `tests` passes when a check recorded with `soturail run` passed on the current files, and fails when the last run failed; `security` fails when a changed file has a probable secret. Everything else is `not_checked`. It used to say `pass` for security, docs and release without looking at anything. A failure sets the workflow to `blocked`.
- `memory recall` and `memory search` cover all memory records, whichever command stored them. `recall` answers that nothing matched instead of showing recent records.
- `spec validate` exits with 1 when a section is missing.
- A decision on a policy item is final. It leaves the queue, and deciding it again is refused.

### Deprecated

- `soturail brain`, `obs`, `reverse` and `tasklet` keep working and say on stderr what to use instead. They repeat what the code, the agent or other commands already give. They may be removed in 2.0.

### Fixed

- Two workflows with the same title on the same day no longer overwrite each other.
- `workflow start --worktree` creates the worktree. It only printed the plan.
- Memory linked to a file is marked as stale when that file changed or was deleted, at the moment it is read. It is left out of context packs, MCP and context selection. Different line endings alone are not a change.
- `brain scan` no longer records facts about SotuRail as verified facts of your project, does not add the same claims again on each scan, and points to the line that supports a claim. If you ran it before, remove `.soturail/brain/claims.jsonl` and scan again.
- `reverse gaps` no longer reports missing documents that only SotuRail has.
- Changes made at the same time by two agents to features, spec tasks or memory proposals are all kept.
- On Windows, two processes that write the same SotuRail file at the same moment no longer fail with `EPERM`.
- `spec task done` refuses a task that does not exist.
- An approved memory proposal no longer stays in the pending list.
- `knowledge verify` reports a pack as stale only when one of its sources changed, not after any change in the repository.
- The diagram validator accepts the other Mermaid diagram types, front matter and `TB`, and finds labels that are not closed.
- `dashboard build` shows the current state instead of the last saved report.
- Context packs no longer call specs approved. SotuRail records no approval for them.

## [1.8.1] - 2026-12-24

Corrections to 1.8.0, found by reviewing it again; see `docs/releases/RELEASE_NOTES_v1.8.1.md`.

### Security

- Secrets that 1.7.1 masked were shown again by 1.8.0. The single redactor of 1.8.0 missed names that only end in `PASSWORD`, `TOKEN` or `SECRET` when they were not at the start of a line, such as `export DB_PASSWORD=...` or `clientSecret: ...`. They reached output, memory, evidence and MCP responses. The outputs of `run`, `expand`, evidence, memory, offloaded context and MCP now have a test with such a value.
- `soturail run` masks the output before it shortens it. A key or a token that the summary cut in two was no longer recognized, and a part of it was shown.
- `memory add` and `memory propose` mask the text before they store it; `memory search` and `memory list` mask records of earlier versions.
- `soturail read` and `soturail format` also mask variables that a script exports and unquoted values in `.env`, YAML, TOML, INI and similar files.
- The Claude Code guard hook refuses `/bin/rm -rf`, `env rm -rf`, `xargs rm -rf`, `find -exec rm -rf`, `then rm -rf` and other forms that passed. It no longer refuses a search for the text, such as `grep 'git push'`.
- Commands that install or remove files also refuse a link to a file that does not exist yet, a backup name that is a link, and a linked `.claude/hooks` directory. The first two could create a file outside the project; the last could delete one.

### Fixed

- A line that only mentions `-----BEGIN PRIVATE KEY-----` no longer hides all the text after it.
- Masking a value in JSON keeps the JSON valid.
- Summaries recognize more failures: `PASSED: 10 FAILED: 2`, `Exit code: 1`, signals, core dumps, mismatches, severities and coverage thresholds.
- `deps docs` reads requirements files in UTF-16, which Windows PowerShell writes, finds Python packages installed with `egg-info`, and names the real package of an npm alias.
- `hooks uninstall` keeps Windows line endings.
- `soturail run -- <program> <arguments>` passes each argument as it was given. One without spaces but with a character such as `(`, `&`, `;` or `"` was read by the shell: `node -e "f(x)"` failed on Linux and macOS, and `a&b` ran `b` as a second command.

## [1.8.0] - 2026-12-24

Safer output and installs; see `docs/releases/RELEASE_NOTES_v1.8.0.md`.

### Added

- `soturail deps docs` supports Python: declared, locked and installed version, and the documents in the installed package. It reads the project's virtual environment as text and never starts Python. `--ecosystem` chooses when a project has both.
- `soturail deps docs` reads the locked version from pnpm, Yarn (1 and later) and Bun lockfiles. It used to report it as unknown.
- The Claude Code hooks ask once for a check when code changed and nothing was executed after that. Optional; no benefit has been measured yet ([limits](docs/hooks/claude.md)).

### Changed

- The optional native reducers run only with `--native` or `--engine native`.
- The npm package no longer contains audits, roadmaps, ecosystem research and old release notes. They stay in the repository.

### Security

- `self baseline` starts npm without `cmd.exe` on Windows. A project directory with `&` in its name was split into a second command.
- The release workflow signs in a separate job. Before, dependencies and tests ran with permission to create attestations. Its actions are pinned by digest.
- The summary printed by `soturail run` is redacted. In 1.7.1 and earlier, a secret in a line that the summary kept was shown, although the full output was redacted.
- The Claude Code guard hook works in projects with `"type": "module"`, where it failed on every call and blocked nothing. It also refuses `git push` and `sudo` at the start of a command, and no longer refuses a harmless command because of its description.
- `soturail read`, `soturail format` and their MCP tools mask probable secrets in files and say how many. The Skills already promised this; the commands did not do it. One redactor replaces four that covered different formats, and it now also recognizes AWS keys, JWTs, fine-grained GitHub tokens and secrets in JSON.
- Commands that install files refuse a link that leaves the project. A cloned repository with `.claude` linked to the user's own configuration turned `hooks install claude` into a change for every project. The same check covers `agents install`, `init --with-docs`, `release notes` and `.soturail/`. If you linked `.soturail/` or a directory in it to another place, replace the link with a real directory.

### Fixed

- Looking for secrets in a very long log line took time that grew with the square of its length: a 200 KB line of one kind took 10 s, now 1.5 s.
- `agents install` never replaces a backup. Running it twice lost the original `AGENTS.md` or other instruction file. `agents uninstall` keeps a copy of a file that was edited after the installation.
- `hooks install` stops when it cannot create a backup. For prompt-only hosts it used to replace the file.
- `soturail run` summaries no longer lose failures. The old reducers picked lines by keyword and dropped the rest without saying so: with `node --test` the name of the failing test and the received value disappeared, and `git log` became "none detected". One excerpt replaces the four reducers: start, end and the recognized failures with their context, in order, and each gap says how many lines it hides and how many of them may report a problem.
- `run --summary-only` shows the result again when the output repeats an earlier run, instead of pointing to a `raw_id` that the agent may not have.
- `hooks install claude` stops without changes when `.claude/settings.json` cannot be parsed. It used to replace the file. The first backup is no longer overwritten by later installs.
- `hooks uninstall` removes what was installed and keeps later edits by the user. For Claude it removed nothing.

## [1.7.1] - 2026-12-24

First 1.7 release on npm. The product code is the same as in the v1.7.0 tag.

### Fixed

- The README described v1.6: it called `dependency.docs` unavailable and left out `deps docs`, contract receipts, `run --summary-only`, the MCP Skills extension and the result of the agent pilot. Three architecture and roadmap pages had the same outdated statement.

## [1.7.0] - 2026-12-24

Tagged, not published to npm; use 1.7.1.

Trustworthy evidence and confined paths; see `docs/releases/RELEASE_NOTES_v1.7.0.md`.

### Security

- Require patched dependencies: MCP server SDK (`>=2.6.0`, advisories affect `<2.3.0`) and zod (`>=4.6.6`).
- Every command that reads or writes a file named by the caller goes through `WorkspaceGuard`. Context offload and restore, ingest, format, validate, memory, diagram, reverse, spec, run workspace, workflow and agent export/install accepted paths or ids that left the project; some of them could write there.
- Guard errors repeat the path the caller wrote. They used to include the resolved absolute path, which reached MCP clients.

### Fixed

- **Evidence that looked current when it was not.** The workspace fingerprint treated a failed `git status` as a clean tree and missed repeated edits in monorepo packages and in dirty files over 10 MB. `evidence collect` marked checks as verified that ran before the code changed. A command that passes while the workspace changes no longer counts; run it again. Unknown Git state never counts as clean.
- Contract scope covers the whole repository, so changes in sibling packages are reported. The foundation digest now covers the baseline commit; contracts created earlier stay valid.
- Execution envelopes also attest the workspace, contract and capability registry, and refuse a governance verdict given for another payload.
- Deleted, renamed and non-ASCII files no longer block evidence as missing sources.
- The repository index follows Git's own file list. It used to include nested worktrees of other tools, nested `node_modules` and paths excluded by nested `.gitignore` files.
- `release check` treats an unreadable `npm audit` report as a failure instead of zero findings.

### Changed

- `context select` reports routing authority per dimension (`expert`, `role`); `authority` can be `mixed`.
- Records are appended in batches. Brain, reverse, observability and dedupe commands no longer lock, reread and flush the file once per record.
- `LICENSE` holds the full Apache-2.0 text instead of the short notice. The terms do not change.
- **`soturail init` is minimal by default**: it creates only `.soturail/` and never writes outside it. The previous starter set (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `docs/`, `examples/`) is opt-in with `soturail init --with-docs`, still without overwriting existing files.

### Added

- The MCP server offers the bundled Skills through the official MCP Skills extension (`io.modelcontextprotocol/skills`, SEP-2640). `soturail.skills.list` stays for hosts without it.
- `soturail contract verify --receipt` keeps a verdict with the digests of the logs behind it; `soturail contract receipts <file>` re-checks each receipt as current, stale, altered or unreadable. A receipt never satisfies readiness.
- `soturail deps docs <package>`: declared, locked and installed version of an npm package and the documents shipped with it, offline. The `dependency.docs` capability is no longer unavailable.
- `soturail run --summary-only`: agent mode that does not mirror output live and prints the reduced summary or, when that is not smaller, the redacted output once, plus a one-line `raw_id` trailer. The default tee mode printed the full output and a summary on top, so `soturail run` always cost an agent more tokens than running the command directly. The core and debug Skills now use it.
- Real-agent qualification suite (`benchmarks/agent-qualification/`, repository tool, not shipped): 12 oracle-scored tasks, baseline / Skills / Skills+MCP arms on Claude Code and Codex, oracle controls in CI, readiness classified from SotuRail verdict codes, and a deterministic dogfood of the published package.

## [1.6.1] - 2026-10-18

**Errata (tag `v1.6.1`, commit `242999a`).** The CHANGELOG and release notes inside the published package and at the tag were written before publication: the CHANGELOG heading reads `[1.6.1] - UNRELEASED` and the release notes say "Status: prepared, not published". v1.6.1 was published to npm on 2026-10-18. The tag is not moved or rewritten; only these two texts are affected, not code or behavior. The corrected texts live on `main`.

Corrective release. Every fix below was found by dogfooding the published 1.6.0 on external projects and by real-agent qualification; see `docs/releases/RELEASE_NOTES_v1.6.1.md`.

### Fixed

- Change contracts can become ready in projects that do not gitignore `.soturail/` (the `soturail init` default). The workspace fingerprint included SotuRail's own raw logs, evidence and metrics, so every recorded run invalidated the evidence it had just written.
- Workspace fingerprints detect edits in projects without a Git work tree by hashing workspace content. Previously every edit was invisible and earlier evidence stayed current (false green). Workspaces too large to scan fail closed.
- `.soturail/.gitignore` is written (only if missing) so raw logs, file snapshots, evidence and caches stay out of Git; `config/config.json`, `contracts/`, `rules/`, `skills/` and `specs/` stay versionable. The project's own `.gitignore` is not modified, and files already tracked stay tracked.
- Missing paths are reported as `Path not found: <path>` instead of Node's raw `ENOENT … realpath` message; the `ENOENT` code is kept.
- `mcp config` includes a host-native `mcpServers` entry pinned to the release (`npx -y soturail@<version>`), usable directly as a Claude Code or Cursor MCP config; the server version no longer depends on whichever `soturail` is first on `PATH`.

### Changed

- The bundled Skills scale ceremony to the task: contracts, impact candidates and evidence verification are for material work; ordinary files are read with the host's tools and `project.read` is kept for untrusted paths, possible secrets and large files; only findings that must outlive the session are recorded as candidates. Security keeps `project.read`.

### Upgrade notes

- Evidence recorded by 1.6.0 in a project that did not gitignore `.soturail/`, or in a project without Git, may now read as stale once. Re-run the checks.
- If `.soturail/` contents were already committed, the new `.soturail/.gitignore` does not untrack them; use `git rm -r --cached .soturail/raw` (and other runtime directories) if needed.

## [1.6.0] - 2026-10-04

Agent-Native Semantic Control Plane. See `docs/releases/RELEASE_NOTES_v1.6.0.md` and `docs/getting-started/migration-v1.6.md`.

### Added

- Added portable Agent Skills: `soturail-core` plus change, debug, review, security, research, knowledge and release task skills, with progressive disclosure and capability bindings.
- Added Capability Descriptor v2, MCP `soturail.capabilities` / extended `soturail.skills.list`, and CLI `capabilities describe`, `skills discover|describe|migrate`.
- Added Semantic Worker candidate artifacts (`soturail.semantic.candidate.v1`) with MCP `soturail.candidates.record` and CLI `candidates record|list`, workspace binding and per-source digests.
- Added the host adapter registry and verified skill projections (`skills export --layout portable --install`) with a generic fallback for unverified hosts.
- Added stable readiness reason codes and multilingual/Unicode fixtures.
- Added `contract revise` (lineage-preserving revisions) and `contract attest` (interactive human attestation receipts).

### Changed

- `contract verify` now builds readiness from recorded runs and human attestation receipts at the current workspace fingerprint; all caller flags are assertions. Contracts keep an immutable baseline, and foundation/source/scope changes require `contract revise` with lineage.
- Keyword skill/context routing is labeled `heuristic-fallback`; agents can declare context expert/role.
- Approved memory uses one canonical store with a one-time receipted migration; context packs omit stale approved memory.
- Slugs, fallback tokens and symbol extraction are Unicode-safe; ASCII results are unchanged.
- Consolidated duplicated helpers and host branches (121 literal host branches to 7).

### Fixed

- The workspace fingerprint ignored further edits to an already-modified tracked file, so stale evidence could look current.
- Change contracts created before implementation could never become ready (`workspace_stale`).
- Approved memory appeared twice in context packs and stale approvals reappeared through the legacy mirror.
- Exported host docs recommended the unsupported `brain export --agent antigravity`.
- Portable skill export paths were wrong when the project root is reached through an alias (macOS `/private/var`, Windows short names).
- ArtifactStore lock acquisition failed with EPERM on Windows under contention.

### Deprecated

- `skills export --layout flat`, host ID `gemini-legacy`, authoring new v1.5 skill packs, and legacy MCP negotiation — removal target v2.0.0.

### Security

- Agents and providers cannot self-assign `verified`, `current`, `approved` or `ready`, including by editing stored candidate files.
- Upgraded vitest past GHSA-82fw-gwwq-j7x9.

## [1.5.0] - 2026-08-24

### Added

- Added WorkspaceGuard, Artifact Registry/Store/Envelope, Workspace Fingerprint, atomic JSON and recoverable JSONL storage foundations.
- Added Run Manifest, canonical Capability Registry and phase-scoped Capability Epochs.
- Added `GovernanceProvider` with deterministic `NativeMinimal`, a fail-closed AGT/ACS boundary, Dual Gate evaluation and exact-digest Execution Envelopes.
- Added workspace-bound Change Contracts/readiness, hard-budget shared context artifacts, raw lifecycle commands and control-plane drift checks.
- Added current architecture, provider, threat-model, benchmark, migration and implementation-tracker documentation.
- Added CycloneDX SBOM, checksums, release manifest, CodeQL, and GitHub build/SBOM attestations.

### Changed

- Replaced the manual MCP path with the official typed SDK, modern `2026-07-28` protocol support and tested legacy negotiation.
- Bound evidence and knowledge artifacts to workspace freshness and cleaned renamed/deleted compiled knowledge topics.
- Changed the supported runtime/CI baseline from Node.js 20/22 to maintained Node.js 22/24.
- Synchronized the optional Rust crate version/license with npm `1.5.0` and Apache-2.0.
- Replaced the feature-dump roadmap with dependency-ordered milestones.

### Fixed

- Prevented path traversal, absolute path and symlink escapes from caller-controlled read surfaces.
- Prevented slug collisions and stale generated knowledge residue.
- Prevented stale verified evidence after workspace changes and partial critical artifact writes.
- Removed the competing `eval/` artifact path in favor of canonical `evals/`.

### Security

- Removed caller-controlled raw disclosure from MCP; MCP raw expansion is always redacted.
- Added raw sensitivity, fingerprint, retention, doctor, inspection and purge metadata.
- Added fail-closed governance behavior and payload-digest binding between evaluation and execution.
- Full dependency audit reports zero known vulnerabilities at release preparation.

### Deprecated

- Node.js 20 is unsupported because it is end-of-life.
- MCP clients must stop sending `allow_raw`; exact disclosure is a local CLI-only decision.

### Migration

- Upgrade to Node.js 22 or 24, refresh MCP tool schemas/configuration, and regenerate artifacts reported stale. See `docs/getting-started/migration-v1.5.md`.

## [1.4.0] - 2026-06-13

### Added

- Added deterministic Knowledge Rail commands: `knowledge estimate|compile|update|verify|list`.
- Added local Evidence And Provenance Rail commands: `evidence collect|verify|report`.
- Added Agent QA dataset, golden and regression commands under `eval`.
- Added Skill Rail 2.0 template, build, fold-in, lint, eval and report commands.
- Added dry-run Tasklet Rail commands: `tasklet create|list|run|export`.
- Added a documentation index, v1.4 command reference and local Markdown link validation.

### Changed

- Reorganized the crowded `docs/` root into task- and rail-focused subdirectories while preserving local links.
- Rewrote README as a concise product landing page.
- Absorbed the previously planned v1.3.0 Knowledge, Evidence and Evaluation scope into v1.4.0.

### Security

- Knowledge compilation remains local and rejects paths outside the project root.
- Evidence reports do not invent verification or silently execute checks.
- Tasklets remain simulation-only and do not execute shell commands.
- Default Agent QA remains offline, deterministic and provider-agnostic.

## [1.2.0] - 2026-06-12

### Added

- Added Harness Lifecycle Rail with `harness init`, `harness audit [--json]`, `session start|end`, `handoff generate` and `feature add|start|done|list`.
- Added safe local lifecycle state under `.soturail/harness/` and `.soturail/state/`, including `feature_list.json`, progress and session handoff artifacts.
- Added deterministic host-export golden checks for identity, safe MCP boundaries and autonomous-runtime overclaim prevention.
- Added Hermes Agent and Odysseus ecosystem classifications, Agent And Harness Synthesis, Security Boundaries, Harness Lifecycle and proposed Conductor docs.
- Added 2026 agent-harness synthesis docs covering Agent QA, Resilience, Evidence/Provenance, Knowledge, Host Router, Tasklet and Agent Governance directions.
- Added planning docs for eval datasets, golden agent tests and optional LLM-as-judge policy.
- Added example workflow templates for validate -> fix -> verify -> report pipelines and multi-agent research/report role packs.

### Changed

- Updated README, roadmap, ecosystem audit, future rails, host compatibility, dashboard, observability, Harness Rail and Skill Rail 2.0 docs.
- Clarified that SotuRail Core remains the local-first harness/context OS while Conductor is a future optional approval-gated mode.
- Staged the post-v1 planning sequence through v1.6.0 without promoting planned rails to implemented status.

### Security

- `harness init` preserves existing files by default.
- `harness audit` and handoff generation do not execute verification commands, read private shell history, upload telemetry or expose destructive MCP tools.

## [1.1.0] - 2026-06-05

### Added

- Added Host Compatibility Rail 1.0 with expanded `agents matrix` metadata and the compatible `soturail.agent-host-matrix.v1` contract id.
- Added `agents doctor --host <host>`, `agents doctor --all` and JSON output for host-specific export safety checks.
- Added mirrored v1.1 agent exports under `.soturail/agents/<host>/` while keeping `.soturail/exports/agents/<host>/` compatibility.
- Added `mcp resources host-manifest --host <host> [--json]` for read-only host resource manifests.
- Added OpenCode-compatible, Antigravity, Gemini legacy-compatible and DeepAgents role-pack export coverage.
- Added host matrix schema, agent export contract, MCP host manifest, OpenCode tutorial and media guide docs.
- Added sanitized local SVG screenshots for status, host matrix and host doctor docs.

### Changed

- Improved host-aware agent reports for OpenCode, Antigravity, Cursor, Gemini legacy and DeepAgents-style targets.
- Improved agent export briefs with safe commands, evidence paths, Project Brain freshness warnings and explicit non-goals.
- Updated README, ROADMAP, schema contracts, stable surface and MCP docs for v1.1 host compatibility.

### Security

- Host manifests remain read-only and set `mutationAllowed: false` and `arbitraryShellExecutionExposed: false`.
- Host exports avoid raw evidence paths, secrets, cloud telemetry claims, destructive MCP claims and autonomous runtime claims.

## [1.0.1]

### Changed

- Updated package and repository licensing metadata to Apache-2.0.
- Aligned README and licensing strategy docs with Apache-2.0.
- No runtime behavior changes intended.

## [1.0.0] - 2026-06-01

### Added

- Added strict v1 schema checks with `self schemas --check --strict`.
- Added strict v1 readiness checks with `self readiness --v1 --strict`.
- Added strict release gates with `release check --strict`.
- Added lightweight maintainability checks with `self code-health` and `self code-health --json`.
- Added lightweight architecture boundary checks with `self architecture --check` and `self architecture --check --json`.
- Added `agents matrix` and `agents matrix --json` for conservative host compatibility reporting.
- Added v1 docs for quickstart, contract, schema contracts, agent hosts, clean-code guidance and architecture boundaries.
- Added v1 golden smoke coverage for stable contracts.

### Changed

- Finalized the v1.0 stable command surface and marked post-v1 rails as experimental/planned.
- Hardened status/report/schema/readiness/native/baseline/MCP JSON output shapes with additive v1 fields where safe.
- Updated release preflight to include strict schema, readiness, code-health, architecture and SotuRail-only docs gates.
- Updated README, ROADMAP, migration and deprecation docs for the stable v1 surface and post-v1 direction.

### Security

- v1.0.0 does not add cloud telemetry, server requirements, destructive MCP tools, native-only runtime requirements or autonomous editing behavior.
- TypeScript fallback remains mandatory, and native acceleration remains optional and benchmark-gated.

## [0.10.1] - 2026-05-31

### Fixed

- Fixed and hardened JSON output contracts so `status --json` and local JSON artifacts are emitted through `JSON.stringify` and covered by parseability tests.
- Added release-preflight validation for invalid local JSON artifacts before publish.

### Added

- Added `self schemas --check` and `self schemas --check --json` for local schema compatibility checks.
- Added `self readiness --v1` and `self readiness --v1 --json` for candidate v1.0 readiness reporting.
- Added v1 preparation docs: stable command surface draft, deprecation policy and migration-to-v1 draft.
- Added v0.10.1 contract tests for status/report/MCP/bench/native/baseline JSON, redaction, observability de-duplication and readiness output.

### Changed

- Improved report latest, report doctor, report diff, agent reports and dashboard cards with clearer next commands and Project Brain stale/suspect guidance.
- Improved dashboard doctor with local JSON parseability checks.
- Improved observability collection with stable event IDs, duplicate skipping, sorted timelines and richer summaries.
- Improved benchmark/native/baseline messaging around stale reports, TypeScript fallback, normal npm installs and clean baseline guidance.
- Improved baseline snapshot warnings for missing GitHub files, release notes, dirty trees, version mismatch and npm pack contents.

### Security

- Report redaction now describes redaction kinds without printing secret values and avoids treating normal package hashes as secrets.
- v0.10.1 does not add cloud, telemetry upload, server mode, destructive MCP tools or breaking command removals.

## [0.10.0] - 2026-05-31

### Added

- Added unified local status artifacts through `status --json`, `status --md` and `status --agent`.
- Added Report Rail commands for build, latest, export, doctor, redact, GitHub summary, agent reports and report diffs.
- Added static local dashboard commands: `dashboard build`, `dashboard open` and `dashboard doctor`.
- Added local observability commands: `obs collect`, `obs summary`, `obs timeline` and `obs export`.
- Added read-only MCP report resource manifest generation with `mcp resources report`.
- Added report redaction and safety checks for obvious token, key and secret patterns.
- Added v0.10.0 docs for status, reports, dashboard, observability, agent-readable reports, MCP report resources and redaction.

### Changed

- Release preflight now checks report redaction safety and references optional status/report/dashboard/observability/MCP evidence.
- Workflow evidence now references local status, report, dashboard, observability and MCP report resource artifacts when present.
- README and roadmap now frame v0.10.0 as local reports before dashboards: no cloud, no telemetry and no server requirement.

### Security

- Static dashboard output has no external CDN/script dependencies and `dashboard doctor` flags external references.
- Report redaction is conservative and avoids exposing obvious fake or real credentials in report handoffs.
- MCP report resources are read-only and do not expose shell execution or report mutation.

## [0.9.0] - 2026-05-31

### Added

- Added Benchmark Rail 2.0 commands: `bench list`, suite-aware `bench run`, `bench compare` and stable `.soturail/bench/latest.*` reports.
- Added lightweight benchmark categories for Project Brain, reducers, JSONL, range hashing, file scanning, workflow evidence, format comparison, JSON validation and release preflight.
- Added `native candidates`, `native candidates --json`, `native status` and `native compare` with benchmark-gated candidate classifications and TypeScript fallback reporting.
- Added `self baseline --check|--zip|--bundle|--pack` for clean source archives, git bundles and npm package snapshots.
- Added benchmark, native candidate and baseline report references to workflow and release evidence.
- Added native performance policy, baseline snapshot and experimental code-graph planning docs.

### Changed

- Improved `native doctor` with benchmark report and candidate-report guidance.
- Improved `bench report` to prefer the new Benchmark Rail 2.0 report while preserving the legacy reducer report fallback.
- Release preflight now treats TypeScript fallback as a required release gate and native availability as optional evidence.

### Security

- Native acceleration remains optional and benchmark-gated. Normal npm install does not require Rust, Cargo or native build tools.
- SotuRail does not claim native speedups unless a local benchmark report proves them.
- Parser/graph work remains a local experimental seed and does not add a graph database, embeddings, cloud service or external LLM dependency.

## [0.8.1] - 2026-05-27

### Added

- Added `brain consolidate --dry-run` with consolidated claim views and Markdown/JSON reports.
- Added stale repair plans through `brain stale --repair-plan` and `brain doctor --repair-plan`.
- Added source-range relocation events when moved evidence can still be matched deterministically.
- Added v0.8.1 Project Brain evaluation cases for deduplication, repair guidance, brief safety, source relocation, rule links, doctor actionability and section limits.

### Changed

- Improved Project Brain agent briefs with bounded sections, verified/suspect/stale separation, current release process, critical commands, recovery pointers and source references.
- Improved `rules from-brain` so stale/suspect claims are excluded from active rules and generated rules link to source claims or decisions.
- Improved `rules doctor`, `brain doctor`, Harness Rail guidance and workflow evidence with stronger Project Brain health signals.
- Updated Project Brain, Knowledge-to-Rules, agent, workflow, harness and evaluation docs with troubleshooting guidance.

### Security

- v0.8.1 does not auto-repair code, docs or claims. Repair plans are guidance for human review.
- Project Brain remains local, deterministic and evidence-first: no LLM calls, embeddings, cloud service or network-required tests.

## [0.8.0] - 2026-05-27

### Added

- Added Verified Project Brain storage under `.soturail/brain/` with JSONL claims, decisions, bugs, gaps, rules and stale events.
- Added JSON materialized views for project profile, architecture, brain index, freshness and doctor reports.
- Added `brain init`, `brain scan`, `brain profile`, `brain recall`, `brain stale`, `brain doctor` and `brain export --agent <host>`.
- Added Reverse Specification Rail commands: `reverse scan`, `reverse claims`, `reverse specs`, `reverse gaps` and `reverse export --target agent`.
- Added `rules from-brain` and `rules doctor` for reviewed brain-derived operational rules.
- Added `eval run --suite brain` and v0.8 brain/reverse smoke coverage.
- Added Project Brain, Reverse Specification Rail and Knowledge To Rules docs.

### Changed

- Agent exports and status guidance now point to Project Brain briefs when useful.
- Workflow evidence now includes Project Brain profile and claim/gap/stale counts when available.
- Evaluation docs now cover the brain suite.

### Security

- Project Brain is local and deterministic: no LLM calls, embeddings, cloud service, network-required tests or mandatory database.
- Brain exports include source references and stale/suspect warnings, and remain review-required before agent handoff.

## [0.7.0] - 2026-05-26

### Added

- Added Workflow Rail 2.0 phase commands: `workflow setup`, title-based `workflow plan`, `workflow work`, `workflow review --all`, `workflow verify` and `workflow diagram`.
- Added deterministic workflow review perspectives for security, docs, tests, release, context and agent readiness.
- Added Diagram Rail commands: `diagram init`, `diagram new`, `diagram audit`, `diagram validate` and `diagram from-workflow`.
- Added generated `.spec.md` visual contracts for diagrams.
- Added focused v0.7.0 tests for release-note paths, workflow phases, harness doctor integration, diagram commands and evidence contents.

### Changed

- Moved release notes into `docs/releases/` and updated release scripts, tests and docs to read `docs/releases/RELEASE_NOTES_vX.Y.Z.md`.
- Improved workflow evidence with review/verify artifacts, offload IDs, harness contract status, diagram validation, evaluation reports and release evidence.
- Improved `harness doctor` with active workflow, contract presence, failure count, latest verification status and suggested prevention action.
- Updated Workflow Rail, Harness Rail, Diagram Rail, spec workflow and release docs for v0.7.0.

### Security

- Workflow verification and diagram validation remain local and do not publish packages, create GitHub releases or run destructive commands.
- Harness contracts still validate by default without executing configured commands.

## [0.6.1] - 2026-05-26

### Added

- Added `soturail eval list`, `soturail eval run` and `soturail eval report` for deterministic local evaluation fixtures.
- Added evaluation coverage for memory recall, context selection, reducers, context routing, role packs, agent-doc hygiene, offload/restore, payload format quality, strict JSON validation, evidence packs, harness scenarios and Diagram Rail validation.
- Added host setup tutorials for Claude Code, Codex, Gemini CLI, Cursor, Antigravity prompt-only workflows, Deep Agents-style role packs, harness workflows, Diagram Rail specs and context formats.
- Added backfilled release notes for v0.5.0 and v0.5.1 so historical GitHub releases can use matching notes files.

### Changed

- Improved `agents doctor`, `agents doctor --verbose`, `agents status`, `agents capabilities` and `agents explain` with clearer next steps, host setup examples, role/context pack guidance and policy reminders.
- Expanded evaluation and benchmarking docs to distinguish token savings from quality preservation.
- Improved workflow evidence packs with changed-file and harness-contract sections.
- Tightened deterministic context routing for code, docs and research queries.

### Security

- Evaluation fixtures remain local-only and do not require network calls, paid APIs, GitHub access, real agent hosts or npm publishing.
- Agent UX guidance continues to default to dry-run, backup-first, project-local installs and no arbitrary MCP shell execution.

## [0.6.0] - 2026-05-26

### Added

- Added `soturail agents capabilities` and `soturail agents capabilities --json` for a host capability matrix.
- Added `soturail agents status` and `soturail agents status --json` for local agent file, export, context, policy and run workspace inspection.
- Added verbose agent doctor output with host capabilities, payload guidance, policy notes and dry-run install suggestions.
- Added experimental `deepagents` and `deepagents-js` agent export targets as context/config artifacts only.
- Added v0.6.0 runtime integration tests for capabilities, status, verbose doctor, dry-run installs, backups and Deep Agents-style exports.

### Changed

- Expanded agent profiles to include OpenCode-style, Amp-style, Kiro-style, Deep Agents-style and Deep Agents JS-style targets.
- Improved agent install dry-runs so they show planned files, backup behavior, context references, payload recommendations, policy warnings and next apply commands.
- Improved generated agent exports with host-aware payload recommendations and policy notes.
- Updated agent runtime, MCP, context pack, policy and structured payload docs for v0.6.0 host-aware setup.

### Security

- Agent installs remain project-local, dry-run/backup-first and review-first.
- SotuRail still does not expose arbitrary shell execution through MCP.
- Deep Agents-style exports do not install dependencies, start autonomous runtimes or claim direct runtime integration.

## [0.5.2] - 2026-05-26

### Added

- Added lightweight v0.5.2 quality fixtures for JSON validation, format comparison, context routing, context budget, workflow evidence, run workspace output and agent docs hygiene.
- Added release notes for the v0.5.2 stabilization milestone.

### Changed

- Updated release reliability tests so package, lockfile, CLI, changelog and release notes sync with the current package version instead of stale hardcoded versions.
- Updated agent integration tests so `agents doctor` expectations validate stable behavior rather than old exact wording.
- Realigned the roadmap so v0.5.2 is CI stabilization and lightweight quality fixtures, while the full evaluation suite moves to v0.6.1.

### Security

- v0.5.2 does not add publish, release, network, native-binary or heavy benchmark requirements.

## [0.5.1] - 2026-05-26

### Added

- Added a light `soturail validate json <file> --strict` seed for JSON parse, duplicate-key, probable-secret and huge-array checks.
- Added a light `soturail format compare <file>` seed for Markdown, JSON, tagged-block and compact-format handoff hints.
- Added v0.5 migration notes for moving from v0.4.x to v0.5.x rails.
- Added structured payload and Diagram Rail examples for v0.5.1 planning.

### Changed

- Improved Memory Rail recall output with score, reason, source, tags, confidence and privacy details.
- Improved Memory Rail doctor output with storage, consolidated count, secret hints and approved-memory export guidance.
- Improved Context Intelligence output with recovery pointers, clearer prune sections and richer budget drivers.
- Improved Run Workspace show/clean output with summary, handoff, evidence and linked artifact status.
- Expanded docs for role packs, agent docs hygiene, approved-memory export and clean-folder onboarding.

### Security

- JSON validation warns about probable secrets before agent handoff.
- Format comparison and structured payload docs recommend redaction, offload and review for large or sensitive payloads.
- No publish, release or arbitrary MCP shell execution behavior changed.

## [0.5.0] - 2026-05-26

### Added

- Added Memory Rail commands for remember, recall, capture, consolidate and doctor.
- Added Context Intelligence commands for select, prune, route, budget, offload and restore.
- Added role-based context packs for planner, executor, reviewer, release-manager and researcher.
- Added Harness Failure Ledger and acceptance contract seed commands.
- Added Policy Approval Queue and policy doctor/validate commands.
- Added Filesystem Evidence Rail snapshot, touched, diff and plan-edit commands.
- Added agent docs hygiene lint, split-context and explain commands.
- Added Skill Boundary Rail suggest and route commands.
- Added MCP exposure report with JSON output.
- Added Run Workspace Rail seed commands under `soturail run workspace`.
- Added Workflow Evidence Pack seed and native doctor fallback diagnostics.

### Changed

- Updated docs to reflect the v0.5.0 MVP rail seeds and the refreshed roadmap.
- Context packs now support role-oriented packs in addition to agent-target packs.

### Security

- MCP still does not expose arbitrary shell execution by default.
- Raw/offloaded context is redacted for probable secrets before reports.
- Risky local actions are represented through policy queue records and explicit decisions.
- Native acceleration remains optional; TypeScript fallback stays available.

## [0.4.1] - 2026-05-22

### Added

- Added v0.4 agent and workflow docs to the `soturail init` scaffold.
- Added agent examples to the `soturail init` scaffold.
- Added workflow examples to the `soturail init` scaffold.
- Added `.gitattributes` to reduce line-ending noise on Windows.
- Added release/preflight protection for required GitHub workflow files.

### Changed

- Improved `soturail agents doctor` next-step guidance.
- Improved Workflow Rail list/show/close UX.
- Updated generated docs to avoid stale fixed-version language.
- Improved first clean project documentation.

### Fixed

- Fixed incomplete v0.4 scaffold output from `soturail init`.
- Fixed stale generated text referencing older SotuRail versions.
- Fixed stale MCP message that referenced v0.3.0.

### Security

- Agent and workflow polish keeps dry-run-first and safe-default behavior.
- No arbitrary shell execution is exposed through MCP.

## [0.4.0] - 2026-05-21

### Added

- Added agent integration registry and exports.
- Added agent-specific prompt/context exports for Claude, Codex, Gemini, Cursor, Antigravity and generic agents.
- Added MCP host configuration helpers.
- Added MCP smoke command.
- Added Workflow Rail with local task state.
- Added optional Git worktree task isolation.
- Added agent integration examples and workflow examples.

### Changed

- Improved hooks dry-run, export and doctor guidance.
- Improved context packs with agent-specific targets and `--target all`.
- Improved installed user experience for agent integration setup.

### Fixed

- Strengthened release package verification to prevent stale CLI/package version mismatches.

### Security

- MCP still does not expose arbitrary shell execution by default.
- Agent config install remains dry-run-first and backup-first.
- Workflow Rail does not push, merge or delete user work without explicit confirmation.

## [0.3.3] - 2026-05-21

### Fixed

- Fixed packed package CLI verification so release gates execute the CLI installed from the generated `.tgz`.
- Avoided npm cache, `npx`, `npm exec` and global CLI false positives in release verification.

### Changed

- Release verification now installs the packed `.tgz` into a clean temporary project and executes `node_modules/soturail/dist/cli.js`.
- Added clearer diagnostics for package verification failures in local and GitHub Actions logs.

### Security

- Runtime audit remains enforced with `npm audit --omit=dev`.

## [0.3.2] - 2026-05-21

### Added

- Added package verification gate that installs the packed tarball in a clean temporary directory before release.
- Added stronger reducers for common developer outputs.
- Added block-level deduplication.
- Added dedupe statistics.
- Added expanded reducer benchmark cases.
- Added safer raw log redaction for `soturail expand`.

### Changed

- Improved `soturail stats` with reducer, dedupe and metadata accounting.
- Improved benchmark reports with net token savings and dedupe savings.
- Improved release validation to prevent package/CLI version mismatch.

### Fixed

- Fixed release process gap where a published package could pass local version checks but still ship stale CLI metadata.
- Fixed reducer behavior for noisy command outputs where important failures could be buried.

### Security

- Raw log expansion redacts probable secrets by default.
- Full raw output requires explicit opt-in.

## [0.3.1] - 2026-05-21

### Added

- Added v0.3 scaffolding to `soturail init`.
- Added first real workflow documentation.
- Added examples for skills, context packs, MCP and hooks.
- Added clean-folder smoke test coverage.
- Added MCP stdio smoke coverage.

### Changed

- Improved `soturail skills list` output.
- Improved starter skill template generated by `soturail skills init`.
- Improved `soturail hooks doctor` with safe next steps.
- Improved documentation for MCP, context packs and installed usage.

### Fixed

- Fixed incomplete v0.3 docs scaffolding in `soturail init`.

### Security

- MCP remains read-oriented and does not expose arbitrary shell execution.
- Hook commands continue to prefer dry-run, backups and human review.

## [0.3.0] - 2026-05-21

### Added

- Added Skill Rail with `soturail skills init`, validation, export and pack commands.
- Added local MCP-compatible JSON-RPC stdio server with read-only resources and safe tools.
- Added cache-friendly context pack builder for Claude, Codex, Gemini, Cursor and generic targets.
- Added v0.3 benchmark categories for Skill Rail, MCP, context packs, hook export and memory workflow.
- Added release automation commands for preflight, npm publish and GitHub release steps.
- Added v0.3.0 release notes.

### Changed

- Strengthened hook command shape with `--agent`, `--mode`, dry-run and export support.
- Expanded release checks to guard pack contents and prevent raw log artifacts in npm packages.
- Updated documentation for Skill Rail, MCP, context packs, comparisons and release workflow.

### Fixed

- Kept CLI version sync through the generated version source introduced in v0.2.3.

### Security

- MCP does not expose arbitrary shell execution in v0.3.0.
- MCP raw log expansion redacts probable secrets unless explicitly requested with `allow_raw=true`.
- Skill validation checks for prompt-injection style instructions, destructive commands and probable embedded secrets.

## [0.2.3] - 2026-05-21

### Fixed

- Fixed stale CLI version output after npm publish.
- Ensured CLI version is derived from package metadata through a single generated source of truth.

### Added

- Added release preflight validation to catch version mismatches before publish.
- Added tests for CLI/package version synchronization.
- Added release notes for v0.2.3.

### Changed

- Improved release process documentation for npm and GitHub releases.

## [0.2.2] - 2026-05-21

### Added

- Added `soturail self` namespace.
- Added `soturail self all`.
- Added self-dogfooding report generation at `.soturail/reports/self-dogfood.md`.
- Added cache-friendly self-report structure with stable project data before dynamic execution data.
- Added expanded benchmark categories.
- Added Windows usage documentation.
- Added Skill Rail and Workflow Rail planning documentation.

### Changed

- Improved release validation flow around build, tests, audit, benchmarks and self-dogfooding.
- Improved stats accounting for tiny terminal outputs.

### Fixed

- Stats now reports when compression is not effective for tiny command outputs because metadata overhead is larger than the raw output.

### Security

- Runtime package audit remains clean with `npm audit --omit=dev`.
- Documented how to evaluate development-only audit findings without using `npm audit fix --force` blindly.


## [0.2.1] - 2026-05-20

### Added

- First public npm release as `soturail`.
- Installation via `npx soturail` and `npm install -g soturail`.
- Native Rust `reduce-json` command.
- Native Rust `run` hot path with tee-stream raw logging and JSON summary sidecar.
- Benchmark categories for terminal compression, agent response compression, JSON/tool payload compression, knowledge structuring and native performance.
- Engine comparison command for TypeScript and native benchmarks.
- Real Claude hook template installer with `.claude/settings.json` and hook script generation.
- Branding documentation and cleaner transparent SVG assets.

### Changed

- JSON reducer now emits compact path/value summaries for noisy tool payloads.
- Knowledge-to-Rules benchmarks are reported as reusable structuring, not failed compression.
- Native explicit mode now fails clearly when the native binary is unavailable.
- Removed the low-value non-technical discovery keyword/topic from package metadata.

### Fixed

- Fixed npm `bin` metadata so the `soturail` CLI resolves correctly through `npx` and global installs.

## [0.2.0] - 2026-05-20

### Added

- Optional std-only Rust reducer crate and native engine detection.
- `soturail run --engine auto|ts|native` and `soturail native doctor`.
- Reproducible benchmark fixtures, JSON results and Markdown reports.
- Stronger terminal reducers and cross-call output dedupe.
- Agent response compression modes through `soturail format`.
- Knowledge-to-Rules ingestion, exports and deterministic validators.
- Agent hook installers with dry-run, backups and prompt-only fallback.
- Expanded Spec-Driven Development commands and validation.
- Pending/approved memory workflow with stale detection.
- CI workflow for Node 20/22 across Linux, macOS and Windows.
- Fox SVG branding and documentation screenshots.

### Changed

- README, roadmap, security and contribution docs now describe v0.2.0 public repository behavior.
- Prompt cache block names now match the stable payload order: `static_header`, `governance`, `config`, `repo_map`, `approved_specs`, `approved_memory`, `dynamic_footer`.

## [0.1.0] - 2026-05-20

### Added

- Initial local-first CLI foundation.
- Workspace initialization, indexing, progressive reading, safe command running and raw expansion.
- Spec, memory, doctor, cache and stats commands.
- Vitest coverage for MVP behavior.
- English-first documentation with pt-BR overview.
