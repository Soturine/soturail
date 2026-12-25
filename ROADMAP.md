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

Measured with an automatic check of the result ([October](docs/audits/v1.7.0-real-agent-qualification-results.md), [December](docs/audits/2026-12-24-evolution-ledger.md)):

- No gain in task success from SotuRail, on small tasks or on larger ones (up to 204 files, two sessions, about 30 rules). Agents solved the larger tasks alone in 40 of 40 runs.
- A perfect list of dependents did not raise success either, so there is no case for a structural provider.
- Installed Skills cost tokens. Codex uses them always, Sonnet often on larger tasks, Haiku never.
- What SotuRail gives is a verdict that does not depend on what the agent says: which checks ran, on which code, and whether they still hold.

## Next

| Work | Start when |
|---|---|
| Release 2.0. The deprecated commands are already removed on `main` | The owner authorizes the tag and the npm version |
| Decide whether specs join Change Contracts, and whether `agents install` adds a block instead of replacing the file | The owner decides |
| Confirm the hook reminder and the MCP Skills extension in a real host | A person runs the host interactively |
| Measure Codex again with the shorter instructions | Codex quota is available |
| Outcome ledger: what happened after a verdict | Somebody needs the outcome, not only the verdict |
| Migration of stored artifacts between versions | A stored format has to change in an incompatible way |

## Removed for 2.0

`brain`, `obs`, `reverse` and `tasklet`, the v1.5 Skill authoring commands and the host ID `gemini-legacy`. On real projects they gave nothing that is not in the code or in another command. The [migration guide](docs/getting-started/migration-v2.md) says what to use instead.

Kept and frozen, without new features: context routing, role packs, `knowledge`, `diagram`, `policy`, `dashboard` and the native reducers.

## Decided against

Code graph, SQLite/FTS index, Design Rail, diagram rendering, agent evolution loop, conductor, and exporters for ATIF and OKF. The [reconciliation](docs/audits/2026-12-24-roadmap-reconciliation.md) has the reason for each and what would open it again.

SotuRail does not become a mandatory cloud backend, model provider or router, vector or graph database, autonomous coding runtime, MCP marketplace, browser automation suite or media pipeline.

## Old roadmaps

Plans from v0.x to v1.6 are kept as history. The [reconciliation](docs/audits/2026-12-24-roadmap-reconciliation.md) covers all 42 historical themes and every open item.
