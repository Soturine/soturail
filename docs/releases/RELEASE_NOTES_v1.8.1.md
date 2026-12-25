# SotuRail v1.8.1 — Corrections to Masking and Guards

Requires Node.js 22 or newer.

**Upgrade if you use 1.8.0 or earlier.** 1.8.0 showed some secrets that 1.7.1 masked. If an agent saw output with a secret, replace that secret. The full list is in the [CHANGELOG](../../CHANGELOG.md).

## Security

- **Named secrets are masked again**, wherever they are in a line: `export DB_PASSWORD=...`, `clientSecret: ...`, fields in JSON. In 1.8.0 they could reach output, memory, evidence and MCP responses.
- **Long keys and tokens** are masked before `soturail run` shortens the output. Before, a part could remain.
- **Settings files**: `soturail read` and `soturail format` mask unquoted values in `.env`, YAML, TOML and INI files.
- **The Claude Code guard hook** refuses more forms of the same commands, such as `/bin/rm -rf` and `xargs rm -rf`, and allows a search that only mentions them.
- **Links that leave the project** are refused in three more cases: a target that does not exist yet, a backup name, and `.claude/hooks` during removal.

## Fixed

- Text after a mention of a private key marker is no longer hidden, and masked JSON stays valid.
- `soturail run -- <program> <arguments>` passes each argument as it was given. `node -e "f(x)"` failed on Linux and macOS, and an argument such as `a&b` was split into two commands.
- Summaries recognize more kinds of failure, such as `PASSED: 10 FAILED: 2`.
- `soturail deps docs` handles UTF-16 requirements files, `egg-info` packages and npm aliases.

## Upgrade notes

- **Run `soturail hooks install claude` again** if you use the hooks. The installed script does not update itself.
- Text that 1.8.0 already stored in `.soturail/`, such as memory records and offloaded context, is not masked again. Look through it if a secret may have passed.

## Known limits

- Redaction recognizes known formats and named fields. An unusual secret can pass.
- The guard hook compares text. It stops accidents, not a command written to avoid it.
- `soturail deps docs` reports `matched` when the lockfile and the installed version agree. It does not check that they satisfy the declared range.
- No gain for agents has been shown on small tasks.
- Receipts are local files. Whoever can write to `.soturail/` can forge them.
