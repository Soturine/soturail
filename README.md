<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Soturine/soturail/main/docs/assets/soturail-logo-dark.svg">
    <img src="https://raw.githubusercontent.com/Soturine/soturail/main/docs/assets/soturail-logo.svg" alt="SotuRail" width="340">
  </picture>
</h1>

[![npm](https://img.shields.io/npm/v/soturail)](https://www.npmjs.com/package/soturail)
[![CI](https://github.com/Soturine/soturail/actions/workflows/ci.yml/badge.svg)](https://github.com/Soturine/soturail/actions/workflows/ci.yml)
[![Security](https://github.com/Soturine/soturail/actions/workflows/security.yml/badge.svg)](https://github.com/Soturine/soturail/actions/workflows/security.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

**SotuRail is a local-first, agent-native engineering control plane for AI-assisted software development.**

A coding agent can say _"tests passed"_ or _"this is ready"_ when the tests ran before the last edit, or never ran. SotuRail works beside agents such as Claude Code, Codex, Cursor and Gemini CLI and checks those claims against recorded evidence tied to the current state of the code.

```text
AI understands.
SotuRail organizes, constrains and proves.
```

**[See how it works on the website](https://soturine.github.io/soturail/)** ([em português](https://soturine.github.io/soturail/pt/)).

It is not another coding agent, a model gateway, a cloud service or a sandbox. It needs no account.

## When to use it

It fits changes where a wrong "done" is expensive:

- work with a defined scope and acceptance criteria, across several modules or packages;
- reviews and releases that need current evidence and explicit human approval;
- regressions where the failing and passing runs must stay recoverable;
- projects that use more than one agent and want the same procedure in all of them.

For a small, low-risk edit, your agent's own tools are enough.

## Install

Requires **Node.js 22 or newer**.

```bash
npm install -g soturail
soturail --version
```

Or without installing: `npx soturail@latest --help`.

## Quickstart

**1. Initialize the project**, from the repository root:

```bash
soturail init
soturail doctor
```

This creates only `.soturail/`, whose own `.gitignore` keeps logs, evidence and caches out of Git. Add `--with-docs` for starter `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `docs/` and `examples/`; existing files are never overwritten.

**2. Install the Skills for your agent:**

```bash
soturail skills export --target claude --layout portable --install
```

| Target | Installed in |
|---|---|
| `claude` | `.claude/skills/` |
| `codex`, `cursor`, `gemini` | `.agents/skills/` |
| `generic` | portable projection for other hosts |

For Claude Code, `soturail hooks install claude` adds optional [hooks](docs/hooks/claude.md) that block destructive shell commands, `sudo` and `git push`.

**3. Talk to the agent normally**, in any language:

```text
"Review this change and only call it ready if the required evidence is current."
"Prepare a release, mas não publique nada sem minha aprovação."
```

## Example: a claim that stops being true

A Change Contract records what a change must satisfy. Here, one criterion is backed by one check:

```bash
soturail contract create docs-refresh \
  --title "Refresh docs" \
  --intent "Keep project documentation current" \
  --criterion "docs check passes" \
  --check "npm run docs:check" \
  --criterion-check "npm run docs:check"
```

Run the check through SotuRail, then verify:

```bash
soturail run -- npm run docs:check
soturail contract verify .soturail/contracts/docs-refresh.json --receipt
```

The contract is `ready`, and the receipt keeps that verdict with the digests of its logs. Now edit a file and ask again:

```bash
soturail contract receipts .soturail/contracts/docs-refresh.json
```

```text
- [stale] ready .soturail/receipts/readiness-docs-refresh-r1-a7043a1c7a2a.json
  The workspace changed after the receipt was issued.
```

`contract verify` now answers `not-ready` until the check runs again on the new code.

Flags such as `--check-passed` or `--human-approved` are only assertions. They do not make a contract ready without a recorded run or an interactive human attestation. See [Contracts and Verification](docs/architecture/contracts-and-verification.md).

## How it works

```text
You ──▶ AI agent ──▶ Skills ──▶ capabilities ──▶ facts: Git, files, tests, schemas
        (meaning)    (procedure)                        │
                                                        ▼
                         ready / not ready ◀── evidence + freshness + policy
```

| Concern | Owner |
|---|---|
| Meaning, intent, ambiguity | AI agent |
| Procedure | Skill |
| Provenance, freshness, evidence, readiness | SotuRail |
| Product decisions and approval | Human |

What the agent infers is stored as a **candidate**. A candidate never becomes `verified`, `approved` or `ready` because the model is confident.

**Skills** tell the agent when and how to use SotuRail, and load only when relevant:

| Skill | Purpose |
|---|---|
| `soturail-core` | Base workflow: discover, select, act, verify |
| `soturail-change` | Controlled software changes |
| `soturail-debug` | Reproduce, diagnose and fix failures |
| `soturail-review` | Review against contracts and evidence |
| `soturail-security` | Security-sensitive work |
| `soturail-research` | Research with sources and provenance |
| `soturail-knowledge` | Source-backed project knowledge |
| `soturail-release` | Release qualification and approval |

**Capabilities** describe each operation: inputs, permissions, side effects and availability. One that is not implemented says `unavailable`.

More: [Agent-Native Semantic Architecture](docs/architecture/agent-native-semantic-architecture.md).

## Command line

The agent is the main user. The CLI serves people, CI and diagnostics:

```bash
# context
soturail index
soturail read README.md --query "architecture"
soturail deps docs zod                    # installed version and the docs it ships (offline)
soturail deps fetch zod@4.6.7             # docs and types of a version you have not installed

# evidence
soturail run -- npm test
soturail run --summary-only -- npm test   # for agents: prints the result once, keeps the full log
soturail evidence collect
soturail evidence report

# discovery and diagnostics
soturail skills discover
soturail capabilities list
soturail release check
```

Full list: [command reference](docs/reference/commands/v1.6-commands.md).

## MCP

SotuRail includes a local MCP server over stdio, built on the official SDK:

```bash
soturail mcp config --agent claude   # or cursor, generic
soturail mcp serve --transport stdio
soturail mcp smoke                   # self-test
```

It exposes typed, bounded tools such as `soturail.capabilities` and `soturail.skills.list`, and offers the Skills through the official MCP Skills extension. It does not run shell commands, and raw logs stay redacted. See [MCP](docs/rails/hosts/mcp.md).

## Security

SotuRail is a **guardrail, not a sandbox**. It confines caller-controlled paths to the project, redacts logs, keeps authority and readiness as separate gates, and binds approved executions to an exact digest. Process isolation and credential security remain with the host and operating system. See the [Threat Model](docs/security/threat-model.md).

## Known limitations

- **No measured gain for agents.** On [small and larger tasks](docs/audits/2026-12-24-evolution-ledger.md), agents did equally well with and without SotuRail, and the Skills cost extra tokens. What it adds is evidence that does not depend on what the agent says.
- `structural.impact` is unavailable. `deps docs` and `deps fetch` are experimental and know npm and Python packages only.
- Loading Skills through the MCP extension was tested with a protocol client, not with a real host.
- Receipts and evidence are local files: whoever can write to `.soturail/` can forge them.
- Attestation confirms an interactive approval, not which person was at the keyboard.
- Prompt-injection phrase scanning is focused on English and is not exhaustive.
- Behavior in production is not proven unless it is captured as evidence.

## Documentation

- **Start:** [Quickstart](docs/getting-started/quickstart.md) · [Usage](docs/getting-started/usage.md) · [First Real Workflow](docs/getting-started/first-real-workflow.md) · [Português](docs/pt-BR/)
- **Concepts:** [Verified Control Plane](docs/architecture/verified-control-plane.md) · [Skills](docs/rails/skills/skill-rail.md) · [Providers](docs/architecture/provider-architecture.md)
- **Project:** [All docs](docs/README.md) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) · [v2.1 Release Notes](docs/releases/RELEASE_NOTES_v2.1.0.md)

Version 2.0 removed the commands that 1.x had deprecated. See the [migration guide](docs/getting-started/migration-v2.md).

## Development

```bash
npm ci
npm run build
npm run typecheck
npm test
npm run docs:check
```

Rust is optional and only accelerates some reducers. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[Apache-2.0](LICENSE)
