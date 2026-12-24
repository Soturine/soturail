# SotuRail v1.7.1 — Trustworthy Evidence

Requires Node.js 22 or 24.

This is the first 1.7 release on npm. v1.7.0 was tagged but not published: its README still described v1.6. v1.7.1 corrects the documentation; the product code is the same.

Compared with v1.6.1, it closes cases where SotuRail showed old or incomplete evidence as current, confines every path given by a caller to the project, and updates dependencies with published advisories. It also adds verification receipts and offline dependency documentation. The full list is in the [CHANGELOG](../../CHANGELOG.md).

## Security

- **Patched dependencies.** Advisories published after v1.6.1 affect the MCP server SDK below 2.3.0 and zod below 4.6.6. This release requires patched versions.
- **Paths stay in the project.** Several commands accepted paths or ids that led outside it, and some could write there. All of them now go through the same guard.

## Fixed

- **Old evidence shown as current.** A failed `git status` counted as a clean tree, and some repeated edits were missed. A check that passed before the code changed, or while it was changing, no longer counts as verified.
- **Contract scope.** Changes in sibling packages of a monorepo are reported.
- **Envelopes.** An execution envelope refuses a verdict given for another payload.
- **Release check.** An `npm audit` report that cannot be read is a failure, not zero findings.

## Added

- `soturail contract verify --receipt` keeps a verdict with the digests of its logs. `soturail contract receipts <file>` shows whether each receipt is current, stale, altered or unreadable.
- `soturail deps docs <package>` shows the declared, locked and installed version of an npm package and the documents shipped with it, offline.
- `soturail run --summary-only` prints a command's result once and keeps the full log recoverable.
- The MCP server offers the bundled Skills through the official MCP Skills extension.

## Upgrade notes

- **`soturail init` creates only `.soturail/`.** Use `soturail init --with-docs` for the starter `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `docs/` and `examples/`.
- Evidence recorded by an earlier version may read as stale. Run the checks again.
- Paths outside the project, previously accepted by some commands, are now refused.
- Contracts created by earlier versions stay valid.

## Known limits

- No gain for agents has been shown. In a [12-task pilot](../audits/2026-12-24-evolution-ledger.md) with Claude Haiku, one repetition, success was the same with and without SotuRail, tokens were 6% higher, and the agent never used it.
- `deps docs` reads npm lockfiles only.
- Loading Skills through the MCP extension was tested with a protocol client, not with a real host.
- Receipts are local files. Whoever can write to `.soturail/` can forge them.
