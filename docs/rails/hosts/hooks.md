# Agent Hooks

SotuRail hook support is cautious. Claude gets conservative safe-hooks and MCP guidance first; Codex, Gemini, Cursor and Antigravity use prompt-only fallbacks when stable native hook APIs are unavailable.

```bash
soturail hooks list
soturail hooks doctor
soturail hooks install --agent claude --mode safe-hooks --dry-run
soturail hooks install --agent claude --mode mcp
soturail hooks install --agent codex --mode prompt-only
soturail hooks install --agent gemini --mode prompt-only
soturail hooks install --agent cursor --mode prompt-only
soturail hooks install --agent antigravity --mode prompt-only --dry-run
soturail hooks uninstall --agent claude
soturail hooks uninstall --agent claude --dry-run
soturail hooks export --agent claude
soturail hooks export --agent codex
soturail hooks export --agent antigravity
```

Installers back up a file before the first change to it, and `uninstall` removes only what SotuRail added. Dry-run prints every file that would change. If a host config location is uncertain, SotuRail generates prompt-only guidance instead of guessing.

Claude hooks block destructive commands and ask once for a check when code changed after the last execution. See [Claude Code Hooks](../../hooks/claude.md) for what they write and their limits.

Always review generated hooks before enabling them. SotuRail should never auto-install unreviewed third-party skills, hooks or scripts.

`soturail hooks doctor` prints safe modes and next commands:

- Claude: `safe-hooks` and `mcp`.
- Codex, Gemini, Cursor and Antigravity: `prompt-only`.
- Start with `--dry-run`.
- Export guidance with `soturail hooks export --agent claude`.
