# SotuRail v2.0.0 — Lighter

Requires Node.js 22 or newer. The full list is in the [CHANGELOG](https://github.com/Soturine/soturail/blob/v2.0.0/CHANGELOG.md).

This release removes what the 1.x releases had deprecated, and every command starts faster. It adds no new function. If you do not use the removed commands, there is nothing to change in your project.

There is also a [website](https://soturine.github.io/soturail/) that explains SotuRail and lets you try its main idea.

## Faster

Each run loads only the command that it needs. Median of 7 runs on Windows, in milliseconds:

| Command | 1.9.0 | 2.0.0 |
|---|---|---|
| `--version` | 783 | 92 |
| `read` | 860 | 288 |
| `memory list` | 1339 | 575 |
| `run` | 1791 | 979 |
| `status --agent` | 2319 | 1153 |

## Removed

Each removed command stops with an error that says what to use. The [migration guide](https://github.com/Soturine/soturail/blob/v2.0.0/docs/getting-started/migration-v2.md) has the full table.

- `soturail brain`, `obs`, `reverse`, `tasklet` and `rules from-brain`. On real projects they gave nothing that is not in the code or in another command.
- `skills template`, `lint`, `eval`, `report`, `build`, `fold-in`, `pack` and `skills export --layout flat`.
- The host ID `gemini-legacy`. Use `gemini`.
- The `brain` fields of `status --json` and reports, two MCP resources, and the `brain` suites of `eval` and `bench`.

## Changed

- `skills init` creates a portable Skill in `.agents/skills/<name>/SKILL.md`.
- `skills validate` checks every Skill in the project.

## Upgrade notes

- Contracts, receipts, recorded runs, memory and Skills made with 1.x keep working. No file under `.soturail/` is deleted.
- v1.5 Skill packs are still read. `soturail skills migrate <name>` converts one.
- MCP clients that use an older revision of the protocol are still accepted.
- Look for the removed names in your scripts, in CI and in the instructions that you wrote for agents.

## Known limits

- No gain in task success has been measured, and installed Skills cost tokens. See the [measurements](https://github.com/Soturine/soturail/blob/v2.0.0/docs/audits/2026-12-24-evolution-ledger.md#larger-tasks).
- Redaction recognizes known formats and named fields. The guard hook compares text and stops accidents, not a command written to avoid it.
- Receipts are local files. Whoever can write to `.soturail/` can forge them.
