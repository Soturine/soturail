# Skill Rail

Skill Rail packages SotuRail operating procedures for AI agents. v1.6 changes the design goal from "export a prompt file for a host" to **make SotuRail discoverable and usable by agents through portable Skills backed by canonical capabilities**.

Commands:

```bash
soturail skills init review-api                       # .agents/skills/review-api/SKILL.md
soturail skills list
soturail skills validate
soturail skills describe soturail-core
soturail skills export --target claude --install      # the directory that the host reads
soturail skills export --target generic               # .soturail/exports/skills/portable/
soturail skills migrate <v1.5 pack>
```

## MCP Skills extension

The MCP server offers the bundled Skills through the official extension `io.modelcontextprotocol/skills` ([SEP-2640](https://modelcontextprotocol.io/seps/2640-skills-extension)): `skills/list` and `skill://<name>/…` resources. Project skills are not served there, because nobody vetted them for the host; they remain visible through `soturail.skills.list`. Checked on 2026-12-25 with Claude Code 2.1.317: it connects and uses the tools, but does not announce support for the extension, so these Skills do not appear among its own. There the agent reads them with `soturail.skills.list`, or you install them with `skills export --install`.

## v1.6 direction

The preferred agent workflow becomes:

```text
task in natural language
        |
agent discovers SotuRail skill metadata
        |
agent loads only relevant SKILL.md
        |
skill references canonical capabilities
        |
agent chooses/uses capabilities
        |
structured candidate artifacts
        |
SotuRail evidence/freshness/readiness
```

The CLI is not removed. It remains a human/CI/debug/fallback surface.

## Portable skill model

SotuRail should align with the common Agent Skills model:

```text
<skill>/
  SKILL.md
  references/     optional
  scripts/        optional
  assets/         optional
  ...SotuRail sidecars when needed
```

`SKILL.md` contains concise discovery metadata plus the workflow. SotuRail-specific metadata should remain compatible sidecar state rather than forcing agents to understand a private skill format.

Host adapters may project the same canonical skill into host-specific directories or metadata. Generic fallback remains mandatory when host-native behavior has not been verified.

## Progressive disclosure

A skill catalog should not flood the prompt.

1. **Discovery** — name + concise description (+ scope/path metadata when supported).
2. **Selected skill** — full `SKILL.md`.
3. **On demand** — references, schemas, examples, scripts and assets.

The Core Skill should teach only:

```text
discover -> select -> act -> verify
```

Detailed domain procedures belong in task skills.

## Initial SotuRail skills

Keep the core catalog small:

- `soturail-core`;
- `soturail-change`;
- `soturail-debug`;
- `soturail-review`;
- `soturail-security`;
- `soturail-research`;
- `soturail-knowledge`;
- `soturail-release`.

More skills require measured need and eval coverage.

## Capability binding

A Skill teaches **when and how** to use a capability. It does not duplicate the capability implementation.

Example:

```text
soturail-change
  uses:
    context.select
    dependency.docs
    structural.impact
    contract.verify
    evidence.verify
```

Those capability IDs remain stable even if providers change.

## Routing

v1.5 `skills suggest/route` uses local keyword scoring. It is useful as an offline fallback and benchmark baseline, but it is not language-neutral semantic authority.

v1.6 primary routing:

1. surface compact skill metadata to the host;
2. let the capable agent choose relevant skills from task semantics;
3. load selected skills progressively;
4. require structured outputs and SotuRail evidence rules;
5. record which skills/capabilities were used for evaluation.

Do not replace one large keyword router with dozens of stack/language-specific routers.

## Language-neutral behavior

Skill machine identity is locale-independent.

A Portuguese, Japanese, Spanish or mixed-language task must be able to select the same canonical capability IDs as an English task.

Rules:

- descriptions may be localized;
- source text is preserved;
- code symbols/paths/commands are never translated silently;
- enums/status IDs remain stable;
- translations are derived views;
- Unicode paths are valid;
- semantic agent output remains `candidate` until proven.

## Safety

Skills may instruct agents, but they do not grant authority.

Keep explicit approval/policy requirements for:

- destructive commands;
- dependency installation;
- external writes;
- npm publish / release creation;
- global configuration writes;
- raw-log disclosure;
- MCP exposure changes;
- secret/credential access.

SotuRail must not assume the host obeyed an exported instruction. Runtime evidence and side-effect verification remain separate.

## Evaluation

Skill evals should test:

- correct trigger/selection;
- correct non-trigger behavior;
- capability choice;
- required evidence;
- multilingual tasks;
- mixed-language projects;
- unsupported assumptions;
- context overhead;
- task correctness;
- recovery from unavailable providers.

See [Agent-Native Semantic Architecture](../../architecture/agent-native-semantic-architecture.md) for the design.

## Implementation status (v1.6.0)

| Piece | Status | Where |
|---|---|---|
| Portable Skill model (`SKILL.md` frontmatter per the Agent Skills specification) | implemented | `src/core/skill-model.ts` |
| Bundled `soturail-core` skill with on-demand `references/` | implemented | `skills/soturail-core/` (shipped in the npm package) |
| Capability bindings (`metadata.soturail-uses`) validated against Capability Descriptor v2 | implemented | `validateSkillModel`, `skillRequirements` |
| v1.5 packs adapted into the same model (no rewrite) | implemented | `loadSkillCatalog` source `legacy-pack` |
| Generic portable export | implemented | `soturail skills export --target generic --layout portable` |
| Task skills: change, debug, review, security, research, knowledge, release | implemented | `skills/soturail-*/` |
| Selection/composition eval fixtures (pt-BR, en, es, ja, mixed, non-trigger) | implemented (data + satisfiability tests) | `tests/fixtures/v160/skill-selection.json` |
| Discovery: MCP `soturail.capabilities` / `soturail.skills.list`, CLI `capabilities describe`, `skills discover/describe` | implemented | `capability-descriptor.ts`, `skill-model.ts` projections |
| Host projections (`--install`, verified Claude/Codex/Cursor/Gemini directories, generic fallback) | implemented | `host-adapters.ts` |
| Agent-led routing; keyword ranking labeled `heuristic-fallback`; agent-declared context routing | implemented | `skill-routing.ts`, `context-intelligence.ts` |
| Candidate recording (`soturail.candidates.record`) | implemented (experimental) | `candidate-store.ts` |

Selection fixtures are scored by agent evaluations; deterministic tests only prove each case is satisfiable by the shipped catalog and does not depend on keyword overlap. Portable skills use the same safety scan as v1.5 packs (`scanSkillText`).

Approval, side-effect and evidence requirements are **derived** from the capabilities a skill uses; a skill does not restate them. Project skills placed in `.agents/skills/<name>/SKILL.md` are loaded into the same catalog.

The v1.5 single-file export (`--layout flat`) was removed in 2.0.

## Agent bootstrap

An agent entering a SotuRail repository needs no CLI knowledge to start:

1. its host loads the `soturail-*` skill metadata (native Agent Skills hosts) — or the agent calls MCP `soturail.skills.list`;
2. it loads `soturail-core`, which teaches discover -> select -> act -> verify;
3. it asks `soturail.capabilities` what exists, what is available or degraded, which side effects need approval and which evidence is required;
4. it loads only the task skills it needs and their references on demand.

The CLI equivalents (`soturail skills discover`, `soturail skills describe <name>`, `soturail capabilities describe <id>`) are thin projections of the same functions for humans, CI and hosts without MCP.
