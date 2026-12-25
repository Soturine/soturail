# SotuRail v2.1.0 — From the spec to the outcome

Requires Node.js 22 or newer. The full list is in the [CHANGELOG](https://github.com/Soturine/soturail/blob/v2.1.0/CHANGELOG.md).

A contract can now start from a written spec, wait for the answers that only a person can give, and keep what happened after the verdict. Installing SotuRail in `AGENTS.md`, `CLAUDE.md` or `GEMINI.md` no longer replaces the file.

## New

- **Contracts from specs.** `soturail contract create <id> --spec <folder>` takes the title, the need and the criteria from `spec.md`. When the spec changes, the contract asks for a revision.
- **Open questions.** `--question` records what still needs an answer, and the contract is not ready until `contract revise --answer` closes it. `--decision` keeps a decision with its reason.
- **Outcomes.** `soturail contract outcome` records whether a change was accepted, rejected, reverted or caused an incident. `contract outcomes` counts how the changes with each verdict ended. An outcome never changes a verdict.
- **Several criteria on the command line.** Repeat `--criterion`, `--check` and `--criterion-check`.
- **`soturail format table`** prints a JSON list of records with the field names once, and checks that nothing was lost.

## Changed

- `agents install` owns only a marked block in the three shared files. `agents uninstall` removes the block and keeps your later edits.
- `context select` also lists files that the matched ones import, when there is room.

## Fixed

- `contract revise` with new criteria no longer keeps the checks of criteria that are gone.

## Upgrade notes

- Contracts, receipts and recorded runs of earlier versions keep working.
- **If you used `agents install` with 2.0 or earlier on a file that had your own text**, that text is in the `.soturail.bak` file beside it, because those versions replaced the whole file. Install again and copy back what you still want. Uninstalling restores it.
- Older versions do not know open questions. They report a contract that has one as modified, never as ready.

## Known limits

- No gain in task success has been measured, and installed Skills cost tokens: on Codex 1.36 times in 12 small tasks, down from 2.2 to 2.6 times in October. See the [measurement](https://github.com/Soturine/soturail/blob/v2.1.0/docs/audits/2026-12-24-roadmap-reconciliation.md).
- Claude Code 2.1.317 does not load Skills over MCP yet. Install the files with `soturail skills export --install`.
- An outcome, like a receipt, is a local file. Whoever can write to `.soturail/` can forge it.
