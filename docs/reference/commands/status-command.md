# Status Command

`soturail status` builds a unified local status model for humans, CI and agents.

```bash
soturail status --json
soturail status --md
soturail status --agent
```

Artifacts:

```txt
.soturail/status/latest.json
.soturail/status/latest.md
.soturail/status/agent.md
```

The status answers what an agent that starts or resumes work needs: uncommitted changes, the checks recorded with `soturail run` and whether each still holds for the current files, the active workflow and feature, the handoff of the last session, and stale memory. `--agent` prints only that.

Release notes, eval, benchmark, native and baseline facts are about SotuRail itself. They are shown only in its own repository (`selfRepository: true`); elsewhere `release.releaseCheck` is `unknown`.

## v1 JSON Contract

`status --json` prints a plain JavaScript object through `JSON.stringify(object, null, 2)`. It must be parseable by `JSON.parse(stdout)`.

The status artifact at `.soturail/status/latest.json` uses the same object. v1 keeps `soturail.status.v1` stable and adds warnings/next commands without requiring network access.

SotuRail status is local-only. It does not call GitHub, upload telemetry or require a dashboard server.
