# Evolution Ledger — 2026-12-24

What this round changed, how it was checked, and what is left. First round: branch `evolve/2026-12-24-hardening`, [PR #4](https://github.com/Soturine/soturail/pull/4), from `main` at `2d53a35`. The [second round](#second-round) followed v1.7.1.

## Why CI was red

Advisories published after v1.6.1 matched unchanged dependencies: MCP server SDK below 2.3.0 and zod below 4.6.6 at runtime, vite and vitest in development. No code had regressed.

## Defects fixed

Each one was reproduced before the fix and has a regression test.

| Area | Defect | Effect |
|---|---|---|
| Paths | Fifteen commands accepted paths or ids outside the project | Reads outside the project; five could write there |
| Fingerprint | Failed `git status` read as a clean tree; repeated edits missed in monorepo packages and dirty files over 10 MB | Old evidence shown as current |
| Evidence | A check that passed before the code changed counted as verified | False verified |
| Runs | The fingerprint was taken only after the command | An edit made during a run was covered by it |
| Contracts | Sibling packages invisible to scope; baseline commit not in the digest | Out-of-scope work could be hidden |
| Envelope | Workspace, contract and registry not compared; a verdict for another payload was accepted | Attestation wider than what was evaluated |
| Audit gate | A registry error has no total and was read as zero | False clean |
| Index | Nested worktrees, nested `node_modules` and nested ignore rules | Foreign and generated files in the agent's context |
| Storage | One lock, reread and flush per record | Brain evaluation took 9–23 s here and timed out on a Windows runner; 3.4 s after |
| Tests | Lifecycle case 1b passed an option its fixture ignored | The main v1.6.1 regression was never covered |

## Review of this branch

A review of the full diff found eight more defects, all fixed with tests. Six came from this round: a receipt stayed current after its contract was edited, a stale failure could be outvoted by another passing check, a changed link was followed outside the project, state of sibling packages counted as a change, submodule files left the index, and `deps docs` missed hoisted and pnpm-linked packages. Two were older: `reverse` read secret files, and `spec task` followed a linked `tasks.md` out of the project.

## Decisions

| Item | Decision | Reason |
|---|---|---|
| Structural provider (STR-001) | Not built | Its gate, a 50+ file benchmark with hidden dependents, has not been run |
| Outcome ledger, decision graph, context spine, migration engine | Not built | No consumer in the product yet; readiness receipts cover the one that exists |
| Design, diagram, knowledge graph, runtime and desktop items | Not built | The roadmap gates on real use; none was found |
| `context pack --format` | Not built | The documentation already presents it as a possible future command |
| Benchmark results in Git | Kept | They support published claims; new ones are archived instead |
| PR #3 | Left open in this round; [reconciled](#pull-request-3) in the second | Its concrete finding, partial routing attributed to the agent, is fixed here |

## Verification

| Check | Result |
|---|---|
| Full test suite (284 tests), typecheck (sources and tests), docs check, MCP smoke, architecture check, npm audit | Pass locally and, on Linux, macOS and Windows with Node 22 and 24, in CI at `30c6c21` |
| Oracle controls (12 tasks) | Pass, locally and in CI |
| Native Rust tests | CI only; no Rust toolchain on the development machine |
| MCP Skills extension | Exercised over stdio with a protocol client; no real host tried |
| Agent qualification, Claude Haiku 5.5, 12 tasks, one repetition | Same success with and without SotuRail (11/12), 6% more tokens. The agent never used SotuRail. [Report](../../benchmarks/agent-qualification/results/candidate-claude-haiku-20261224.report.md) |
| Other hosts, and the MCP arm | NOT_RUN |

## Open

- The Haiku pilot shows what SotuRail costs when it is installed and ignored, not what it costs or gives when used. One repetition only indicates a direction.
- The 2.2× overhead of October was measured on Codex, which does use SotuRail. It has not been measured again; that the shorter instructions reduce it is a hypothesis.
- Claude does not choose the Skills on small tasks. Whether it should is a product question: the instructions now tell agents that small changes need nothing extra.
- Receipts and evidence are local files. An actor who can write `.soturail/` can forge them.

Decisions only the owner can make:

- npm trusted publishing has to be configured on npmjs.com.
- `main` has no branch protection.

## Second round

After v1.7.1, on branch `evolve/next`. The changelog lists every change; this section keeps what it does not say.

### Why agents did not use SotuRail

- In all recorded runs, Codex used it in every task and Claude almost never, with the same eight Skills available. Claude chooses a Skill by its description, and small tasks do not match "in a SotuRail repository". That is the right choice for a small task.
- The path that does not depend on the model's choice, the Claude Code hooks, was broken: the guard failed in ES module projects, suggestions went to a stream that Claude never sees, and uninstall removed nothing.
- With working hooks, [10 repetitions of one task](../../benchmarks/agent-qualification/results/hooks-claude-haiku-t10-20261224.report.md) gave the same success (10/10) and no unverified delivery with or without them, at 4% more cost. The problem that the reminder addresses did not occur, so the result is inconclusive.
- Correction: an earlier reading said that Haiku often delivered without verification. The metric counted reports written after the tests. Counting code only, it is 2 of 48 Haiku runs and 0 of 25 Sonnet runs. (Until v1.9 this page said 3; see the third round.)

Decision: no change to the Skill descriptions, because a change could not be measured in this round, and nothing that forces a call.

### Found by the audit

| Defect | Effect | Since |
|---|---|---|
| Summaries of `run` printed secrets; `read` and `format` did not mask at all | Secret in the agent's context | 1.7.1 and earlier |
| Four redactors with different coverage | A secret masked in one place appeared in another | same |
| `agents install` replaced its own backup | The user's instruction file was lost after two runs | same |
| Installs followed links out of the project | A cloned repository could turn a project install into a global one | same |
| Summaries dropped the failing test and said nothing about omissions | The agent read less than what happened | same |
| Release job signed with dependencies and tests running beside it | A compromised dependency could create an attestation | same |

### Pull request #3

One document with proposals and no code. Every point was checked against the code:

| Proposal | Status | Where it is now |
|---|---|---|
| Do not store a closed list of methods; no mandatory TDD; smallest sufficient process | Already met | `AGENTS.md`, workflow section; no such list exists in the schemas |
| SR-S1: routing attributed to the agent when only one field was declared | Implemented (`5d6d3d9`, PR #4) | `context-intelligence.ts`, field `authority`; test in `trust-boundaries.test.ts` |
| SR-S1: does the selection help, with equal budgets? | Needs an experiment | `ROADMAP.md`, first row of "Next" |
| SR-S2: stale evidence, missing criterion, partial check, denied authority, forged receipt and wrong digest must fail | Implemented | Contract lifecycle, governance and trust boundary suites |
| SR-S2: another valid method must not fail | Already met | Readiness looks at required checks, never at a method name |
| SR-S3: a reducer can keep the expected text and lose the critical line | Confirmed and fixed | `excerpt.ts` replaces four reducers; adversarial cases in `excerpt.test.ts` |
| SR-S3: local suites are not a measure of agent quality | Already met | README limits: "No measured gain for agents yet" |
| Compare bare agent, Skill and control plane | Partially done | Pilots of October and December, with MCP and hooks arms; larger tasks remain |
| Raw disclosure stays denied through MCP | Already met | MCP integrity suite |
| Its external references | Superseded | Research review of 2026-12-24 |

Nothing in it is lost by closing it. Merging the document would create a second source for these rules.

### Where the project stands

| | |
|---|---|
| Demonstrated | A verdict from recorded runs instead of statements; evidence that expires when one byte changes; receipts that show edits; installed, locked and declared versions compared offline for npm and Python; summaries that state what they hide |
| Architecture only | Execution envelopes, capability epochs, dual gate: tested, but no agent run has needed them |
| Equal to others | Skills, MCP server, redaction |
| Behind | RTK in command filters and adoption, OpenSpec and Spec Kit in specification, Serena in code structure, Context7 in online documentation |
| Repeats the host | Memory, context selection, dashboards, task lists |
| No evidence | Better results for an agent |

Recommendation: present SotuRail as the layer that shows whether a change was really verified, and nothing wider. The large command surface weakens that message; the roadmap lists what to question before 2.0.

### Not run

| Item | Reason |
|---|---|
| Hook reminder in a real Claude Code session | The permission system refused a nested session without prompts |
| More agent benchmarks, Codex again, SWE-bench | Same mechanism, and model cost needs approval |
| Release and npm workflows after the change | They run only on a new tag |
| Comparison with RTK | Not installed; a claim would need a fair benchmark |

Not changed on purpose: `agents install` replaces an existing `CLAUDE.md`, `AGENTS.md` or `GEMINI.md` (with a backup), while `hooks install` adds a block to the file. Joining the two would change a stable command, so it is a question for 2.0.

Decided by the owner after the first round: PR #4 merged, full license text added, version set to 1.7.0, release of v1.7.0 authorized.

## Third round

After v1.8.0: [PR #14](https://github.com/Soturine/soturail/pull/14) (v1.8.1), [#15](https://github.com/Soturine/soturail/pull/15), [#16](https://github.com/Soturine/soturail/pull/16) and [#17](https://github.com/Soturine/soturail/pull/17). The [roadmap reconciliation](2026-12-24-roadmap-reconciliation.md) says where every planned item ended.

### What a second review of v1.8.0 found

A review that did not take part in writing v1.8.0 read the change again.

| Defect | Effect | Since |
|---|---|---|
| One redactor instead of four lost names inside a line, such as `export DB_PASSWORD=` | Secrets that 1.7.1 masked were shown and stored | **1.8.0** |
| `run` masked after shortening | A piece of a long key stayed | 1.8.0 |
| The guard missed `/bin/rm -rf`, `xargs rm -rf` and others, and blocked searches for the text | False safety and wrong blocks | 1.8.0 |
| Links to files that do not exist yet, and backup names | A file outside the project could be created | 1.8.0 |
| Removing the redaction from four outputs broke no test | The first defect passed every check | 1.8.0 |

The lesson is the last row. Each output now has a test with a secret that only its name reveals.

CI found one more, in the test and not in the review: `soturail run -- node -e "f(x)"` never worked on Linux and macOS, and `a&b` ran a second command on Windows.

### The rails on real projects

All ten rails that no agent had used were run on tRPC, TanStack Query, a private project and this repository.

- Only memory and the session handoff hold facts that are not in the code.
- `workflow review` said `pass` without looking, and `brain scan` stored facts about SotuRail as verified facts of any project. Fixed.
- `status --agent` and the installed instructions sent agents to commands about SotuRail's own release. This may be part of the 2.2× token use measured with Codex in October. It was not measured again.

### Larger tasks

83 and 204 files, two sessions with a fact that becomes wrong in between, and about 30 rules in four documents. 40 runs; the hidden checks of the result passed in all of them.

| Arm | Model | Success | Tokens against the baseline of the same tasks |
|---|---|---:|---:|
| Baseline | Haiku 5.5 | 12/12 | — |
| Perfect list of dependents in the prompt | Haiku 5.5 | 6/6 | −33% |
| Skills | Haiku 5.5 | 6/6 | +20%, without using SotuRail |
| Hooks | Haiku 5.5 | 8/8 | no wrong block |
| Baseline | Sonnet | 4/4 | — |
| Skills | Sonnet | 4/4 | +29%; a Skill was chosen in 3 of 4 |

Current models solve these tasks alone. That leaves no room to show a gain in success, and it means that the structural provider has no case. The samples are small and the token differences vary a lot between runs.

Two mistakes in the harness are worth keeping.

The metrics treated a check that ran and failed as a check that never ran, and blamed the second agent for a test that the simulated teammate had broken. One Sonnet run with Skills was reported as a regression, a false verification and a wrong "not ready". In fact it ran the suite after its last edit, saw the failing test, explained the cause and said that the work was not ready. The rules now have tests, and the stored runs were measured again. Only that run and one of the 48 older ones changed.

With permissions that the prompt did not state, one refused command made the agent give up on running anything. The first runs were discarded.

### Not run

| Item | Reason |
|---|---|
| Codex | Another subscription |
| MCP arm, and v1.7.1 against v1.8 | Agents did not call SotuRail in these tasks, so the arms could not differ in success |
| RTK, Serena, CodeGraph and others side by side | A perfect provider showed no gain in success; published studies are in the [research index](../ecosystem/2026-external-research-master-index.md#second-review-of-2026-12-24) |
| Hook reminder in an interactive session | Needs a person |
| MCP Skills in Claude Code | [Not supported with `claude -p`](https://code.claude.com/docs/en/skills), so it needs a person. Claude Code 2.1.358 connected to the server. A client written for this check read all 8 Skills with protocol 2026-07-28; every digest, size and error code was as the specification asks |
