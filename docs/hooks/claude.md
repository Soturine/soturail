# Claude Code Hooks

Optional. The hooks run inside Claude Code, so they work even when the agent does not choose a SotuRail Skill.

```bash
soturail hooks install claude --dry-run
soturail hooks install claude
soturail hooks uninstall claude
```

| Event | What the hook does |
|---|---|
| Before a shell command | Refuses recursive forced deletion, `sudo`, `git push`, piping a download into a shell and raw disk copies |
| After an edit or a command | Notes that a code file changed, or that a command executed code |
| When the agent finishes | If code changed and nothing was executed after that, asks once for a check, or for a clear statement that the change was not verified |

Installing writes `.claude/hooks/soturail.cjs` and adds entries to `.claude/settings.json`. Your other settings and hooks stay, and the first version of the file is kept as `settings.json.soturail.bak`. If the settings file cannot be parsed, nothing is changed. Uninstalling removes only what SotuRail added.

The notes live in `.soturail/hooks/sessions/`, which Git ignores. They hold file names and no command text.

## Limits

- The guard matches command text. It stops common accidents, not a determined bypass, and it does not replace Claude Code permissions.
- The reminder is not evidence and does not affect readiness. It sees edits made with the edit tools, not files changed by a shell command.
- It does not judge whether the executed command was the right check or whether it passed.
- Seen in Claude Code 2.1.317 on 2026-12-25: after an edit without a check, the reminder appeared once, and the agent told the user that the change was not verified.
- Effect: in 10 repetitions of one task with Claude Haiku, the hooks recorded events correctly, raised no false alarm and cost about 4% more. The agent always verified its work without them too, so no benefit was shown.

If you installed the hooks with SotuRail 1.8.0 or earlier, install them again. The old scripts miss forms such as `/bin/rm -rf` and `xargs rm -rf`; those of 1.7 also did not run in projects with `"type": "module"`.
