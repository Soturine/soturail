# SotuRail v1.9.0 — Only What Is Known

Requires Node.js 22 or newer. It includes the security corrections of [v1.8.1](RELEASE_NOTES_v1.8.1.md). The full list is in the [CHANGELOG](../../CHANGELOG.md).

The older commands were run on real projects. Some reported results that they had not checked, and some described SotuRail instead of the project. This release corrects that.

## New

- `soturail deps fetch <package@version>` downloads the README, changelog and types of one exact npm or PyPI version, to study an upgrade before installing it. It installs and runs nothing.

## Changed

- **`soturail status --agent`, reports and the installed agent instructions are about your project**: which recorded checks still hold, the active work, the last handoff and stale memory.
- **`workflow review` says `pass` only with evidence.** What it cannot check is `not_checked`, and a failure blocks the workflow.
- **Memory linked to a file becomes stale when the file changes**, and is then left out of what agents receive.
- `spec validate` exits with 1 when a section is missing, and a decision on a policy item is final.

## Deprecated

`soturail brain`, `obs`, `reverse` and `tasklet` still work and say what to use instead. They may be removed in 2.0. If one of them is useful to you, open an issue.

## Fixed

- Changes that two agents make at the same time are all kept, and simultaneous writes on Windows no longer fail with `EPERM`.
- `workflow start --worktree` creates the worktree, and two workflows with the same title no longer overwrite each other.
- `brain scan` no longer stores facts about SotuRail as facts of your project.

## Upgrade notes

- **Run `soturail agents install` again** if you used it. It replaces the instruction file and keeps a backup, so move your own text back if you had added any.
- **Run `soturail hooks install claude` again** if you use the hooks and come from 1.8.0 or earlier.
- If you ran `brain scan` before, remove `.soturail/brain/claims.jsonl`.
- Scripts that read `workflow review` or `status --agent --json` may need to accept `not_checked` and `unknown`.

## Known limits

- No gain in task success has been measured, on small tasks or on larger ones, and installed Skills cost tokens. See the [measurements](../audits/2026-12-24-evolution-ledger.md#larger-tasks).
- `deps docs` does not check that the installed version satisfies the declared range.
- Redaction recognizes known formats and named fields. The guard hook compares text and stops accidents, not a command written to avoid it.
- Receipts are local files. Whoever can write to `.soturail/` can forge them.
