# SotuRail v1.8.0 — Safer Output and Installs

Requires Node.js 22 or newer.

**Upgrade if you use 1.7.1 or earlier.** Those versions could show a secret from command output or from a file to the agent, and some install commands could write outside the project or lose a file. The full list is in the [CHANGELOG](../../CHANGELOG.md).

## Security

- **Secrets in output.** The summary printed by `soturail run` was not masked, and `soturail read`, `soturail format` and their MCP tools masked nothing. All of them now use one redactor, which also knows AWS keys, JWTs and fine-grained GitHub tokens. If an agent saw output with a secret, replace that secret.
- **Installs stay in the project.** `hooks install`, `agents install`, `init --with-docs` and others refuse a link that leads outside. A cloned repository could use one to change your own configuration.
- **The Claude Code guard hook works in ES module projects.** There it failed on every call and blocked nothing.
- **Release signing** runs in a job without dependencies or tests.

## Fixed

- Summaries keep the failures they recognize, with their context, and say how many lines each gap hides and how many of those may report a problem. They used to lose the name of the failing test.
- `agents install` never replaces a backup. Running it twice lost the original `AGENTS.md`, `CLAUDE.md` or `GEMINI.md`.
- `hooks install claude` merges with your settings, and `hooks uninstall` removes only what was installed.

## Added

- `soturail deps docs` supports Python projects, and reads locked versions from pnpm, Yarn, Bun, uv, Poetry, PDM, Pipenv and pip files.
- The Claude Code hooks can ask once for a check when code changed after the last command that ran code. In ten repetitions of one small task it was never needed, so no benefit has been shown.

## Upgrade notes

- **Run `soturail hooks install claude` again** if you installed the hooks with an earlier version.
- `.soturail/`, or a directory in it, that is a link to a place outside the project is refused. Replace it with a real directory.
- The native reducers run only with `--native` or `--engine native`.
- Audits, roadmaps, research and old release notes are no longer in the npm package. They stay in the repository.

## Known limits

- No gain for agents has been shown on small tasks. Larger tasks were not measured.
- Redaction recognizes known formats and named fields. An unusual secret can pass.
- The hook reminder and the MCP Skills extension were not confirmed in a real host.
- `deps docs` is experimental and does not look online.
- Receipts are local files. Whoever can write to `.soturail/` can forge them.
