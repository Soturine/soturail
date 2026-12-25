# Migration to v2.0

v2.0 removes what the v1 releases had marked as deprecated. Contracts, recorded runs, evidence, memory and Skills keep working without changes, and SotuRail deletes no file under `.soturail/`.

## Removed commands

A removed command stops with an error that says what to use.

| Removed | Use instead |
|---|---|
| `soturail brain`, `rules from-brain` | `soturail memory`. A record linked to a file becomes stale when that file changes |
| `soturail obs` | `soturail status --agent` and `soturail evidence collect` |
| `soturail reverse` | Let the agent read the code, and keep what should last with `soturail memory capture --from-file` |
| `soturail tasklet` | A Skill (`soturail skills init`) or the commands of your agent |
| `soturail skills template`, `lint`, `eval`, `report`, `build`, `fold-in`, `pack` | `soturail skills init`, `validate` and `export`; `soturail knowledge compile` for documents |
| `soturail eval run --suite brain` | None: it tested the removed commands |
| `soturail bench run --suite brain` | `--suite storage` for the two cases that were not about the brain |

If you do not need them, you can delete `.soturail/brain/`, `.soturail/observability/` and `.soturail/tasklets/`.

## Skills

- `skills init <name>` creates a portable Skill in `.agents/skills/<name>/SKILL.md`. It used to create a v1.5 pack in `.soturail/skills/`.
- `skills export` writes only the portable layout. `--layout portable` is still accepted, `--layout flat` is refused.
- `skills list` is the same as `skills discover`, and `skills validate` checks every Skill, not only the v1.5 packs.
- v1.5 packs are still read. `soturail skills migrate <name>` copies one to the portable layout.

## Hosts

The host ID `gemini-legacy` is gone. Use `gemini`.

## Outputs that scripts may read

- `status --json` and `report` no longer have `brain`. Each `schemaVersion` is the same, because the fields that the [schema contracts](../reference/schemas/schema-contracts.md) require did not change.
- MCP no longer lists `soturail://brain/status` and `soturail://observability/timeline`.
- `eval golden` and `eval dataset run` no longer have the case `tasklet-dry-run`.

## Not removed

The MCP server still accepts clients that use an older revision of the protocol. v1.6 had announced the end of that for 2.0, but a host that has not moved to the 2026-07-28 revision would stop working.
