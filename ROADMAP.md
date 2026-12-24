# SotuRail Roadmap

Future work and the conditions for starting it. This is the only plan: current contracts are in `docs/reference/` and `docs/architecture/`, history is in the [changelog](CHANGELOG.md), and the status of each item is in the [implementation tracker](docs/roadmap/verified-control-plane-implementation-tracker.md).

```text
AI understands.
SotuRail organizes, constrains and proves.
```

## How work is chosen

- Agents interpret language, requirements and ambiguity. Deterministic code answers what can be proved: Git state, paths, hashes, exit codes, freshness, permissions and gates.
- New work needs a consumer and evidence. An old plan, a name in a document or an idea from another project is not enough.
- Keyword lists and language-specific heuristics are allowed only as a marked fallback.
- Prefer removing or shortening a surface over adding one.

## What the evidence says so far

Measured on small tasks with an automatic check of the result ([October](docs/audits/v1.7.0-real-agent-qualification-results.md), [December](docs/audits/2026-12-24-evolution-ledger.md)):

- No gain in task success from SotuRail. Codex used it in every task and spent 2.2–3× the tokens in October; this has not been measured again. Claude almost never chose the Skills.
- No task failed because structural facts were missing.
- Defects that made agents worse were found and fixed: false "not ready" verdicts, summaries that lost the failing test, and a guard hook that blocked nothing.

## Next

| Work | Start when |
|---|---|
| Measure agents on larger, riskier tasks, with three or more repetitions | The owner approves the model cost |
| Confirm the hook reminder and the MCP Skills extension in a real host | A person runs the host interactively |
| Receipts that link an execution envelope to what happened afterwards | A consumer needs the outcome, not only the verdict |
| Knowledge that becomes stale when a source it depends on changes | Real use shows stale knowledge being trusted |
| Online source for `dependency.docs` | The installed package often fails to answer; the result must carry source, version and digest |
| `StructuralProvider` | A benchmark with 50+ files and dependents that the prompt does not name shows fewer misses in 2 of 3 repetitions |
| Migration of stored artifacts between versions | A stored format has to change in an incompatible way |

## Candidates for removal in 2.0

These commands have tests, but none appears in any recorded agent transcript: `tasklet`, `dashboard`, `obs`, `reverse`, `harness`, `brain`, `memory`, `policy`, `spec` and `diagram`. The tasks were small, so this is a reason to ask and not yet a reason to remove. Before 2.0, ask users, then deprecate what nobody needs, following the [deprecation policy](docs/reference/contracts/deprecation-policy.md).

## Optional, later

A rebuildable SQLite/FTS index, multilingual semantic search after a benchmark, an AGT/ACS governance provider after a pinned upstream contract, and a conductor that uses stable contracts and approval boundaries.

## Not planned

SotuRail does not become a mandatory cloud backend, model provider or router, vector or graph database, autonomous coding runtime, MCP marketplace, browser automation suite or media pipeline.

## Old roadmaps

Plans from v0.x to v1.6 are kept as history. The [reconciliation of 42 historical themes](docs/audits/historical-roadmap-reconciliation-2026-10-18.md) says what was delivered, changed, postponed or dropped.
