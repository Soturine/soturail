# Evolution Ledger — 2026-12-24

What this round changed, how it was checked, and what is left. Branch `evolve/2026-12-24-hardening`, [PR #4](https://github.com/Soturine/soturail/pull/4), from `main` at `2d53a35`. Nothing was released.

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

A review of the full diff found eight more defects, all fixed with tests. Six came from this round: a receipt stayed current after its contract was edited, a stale failure could be outvoted by another passing check, a changed link was followed outside the project, state of sibling packages counted as a change, submodule files left the index, and \u0060deps docs\u0060 missed hoisted and pnpm-linked packages. Two were older: \u0060reverse\u0060 read secret files, and \u0060spec task\u0060 followed a linked \u0060tasks.md\u0060 out of the project.

## Decisions

| Item | Decision | Reason |
|---|---|---|
| Structural provider (STR-001) | Not built | Its gate, a 50+ file benchmark with hidden dependents, has not been run |
| Outcome ledger, decision graph, context spine, migration engine | Not built | No consumer in the product yet; readiness receipts cover the one that exists |
| Design, diagram, knowledge graph, runtime and desktop items | Not built | The roadmap gates on real use; none was found |
| `context pack --format` | Not built | The documentation already presents it as a possible future command |
| Benchmark results in Git | Kept | They support published claims; new ones are archived instead |
| PR #3 | Left open for its owner | Its concrete finding, partial routing attributed to the agent, is fixed here |

## Verification

| Check | Result |
|---|---|
| Full test suite (284 tests), typecheck (sources and tests), docs check, MCP smoke, architecture check, npm audit | Pass locally and, on Linux, macOS and Windows with Node 22 and 24, in CI at \u0060\u0060\u006030c6c21\u0060\u0060\u0060 |
| Oracle controls (12 tasks) | Pass, locally and in CI |
| Native Rust tests | CI only; no Rust toolchain on the development machine |
| MCP Skills extension | Exercised over stdio with a protocol client; no real host tried |
| Agent qualification, Claude Haiku 5.5, 12 tasks, one repetition | Same success with and without SotuRail (11/12), 6% more tokens. The agent never used SotuRail. [Report](../../benchmarks/agent-qualification/results/candidate-claude-haiku-20261224.report.md) |
| Other hosts, and the MCP arm | NOT_RUN |

## Open

- The Haiku pilot shows what SotuRail costs when it is installed and ignored, not what it costs or gives when used. One repetition only indicates a direction.
- The 2.2× overhead of October was measured on Codex, which does use SotuRail. It has not been measured again; that the shorter instructions reduce it is a hypothesis.
- Claude does not choose the Skills on small tasks. Whether it should is a product question: the instructions now tell agents that small changes need nothing extra.
- `deps docs` reads npm lockfiles only.
- Receipts and evidence are local files. An actor who can write `.soturail/` can forge them.

Decisions only the owner can make:

- `LICENSE` holds the short Apache notice, not the license text, so GitHub cannot identify it.
- npm trusted publishing has to be configured on npmjs.com.
- `main` has no branch protection.
- Version, tag, GitHub release and npm publication.
