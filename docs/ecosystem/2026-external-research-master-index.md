# 2026 External Research Master Index

This is the cumulative navigation index for external projects, standards and patterns that influenced SotuRail architecture and roadmap.

It is **not** a claim that SotuRail vendors, embeds, depends on or outperforms every item listed here. Detailed historical notes remain in [External Projects Audit](external-projects-audit.md), [Ecosystem Influences](ecosystem-influences.md), [Comparisons](comparisons.md), and [Agent And Harness Synthesis](agent-harness-synthesis-2026.md).

## Classification

A reference may appear in more than one class.

- **SKILL / PROCEDURE** — teaches an agent how to work.
- **RUNTIME / AGENT** — executes the reasoning/editing loop.
- **PROVIDER / ENGINE** — supplies one replaceable capability.
- **SERVICE / MCP** — external capability/documentation/integration surface.
- **STANDARD** — interchange or control contract.
- **APP / VERTICAL** — product reference whose narrow patterns may be useful.
- **BENCHMARK / RESEARCH** — comparison or architecture reference.
- **DO-NOT-CORE** — may interoperate later but should not define the core.

## Core decision

```text
Skill    -> teaches procedure
Provider -> supplies capability
Runtime  -> executes agent work
Standard -> defines interchange/control
Benchmark-> measures behavior
SotuRail -> exposes canonical capabilities, trust state, provenance,
            freshness, evidence, policy and readiness across those surfaces
```

v1.6 adds a crucial refinement:

```text
AI / Semantic Worker -> understands natural language and project meaning
SotuRail trust core   -> constrains and proves objective states
```

## Skills / operating procedures

| Reference | Pattern absorbed | SotuRail decision |
| --- | --- | --- |
| Ponytail | change economy, reuse, minimal sufficient intervention | skill/procedure influence; evaluate behavior, not LOC alone |
| Hallmark | focused design skill structure | skill packaging/eval reference |
| Matt Pocock grilling / clarification | ask decisions, discover facts, maintain frontier | Decision Graph / clarification procedure |
| reverse-skill | skill routing, regression cases, tool index, scope/evidence | Skill Router/eval influence |
| ECC | skills + agents + hooks + commands, cross-host packaging | capability/skill security and progressive loading influence |
| HyperFrames | skill/workflow routing and focused loading | capability budget / skill routing influence |
| book-to-skill | document -> structured skill/reference packs | Knowledge -> Skill pipeline |
| Caveman-style prompting/compression | compact instructions / linguistic compression | benchmark/reference only; correctness must survive |
| Three Man Team | role-scoped workflow/handoff procedure | Artifact Handoffs / role context influence |

## Runtime / agent / harness references

| Reference | Pattern absorbed | SotuRail decision |
| --- | --- | --- |
| Claude / Claude Code | agent runtime + Skills/MCP/instructions | host adapter / semantic worker |
| OpenAI Codex | coding agent + Skills/tool use | host adapter / semantic worker |
| Cursor | coding agent + Agent Skills/rules | host adapter / semantic worker |
| Gemini CLI / compatible hosts | agent runtime/instruction surface | host adapter where verified |
| Kimi-compatible/generic agents | semantic worker concept | generic portable fallback until native support verified |
| MiMoCode | coding harness/runtime | RuntimeProvider/reference, not core clone |
| AgentScope | agent framework | future RuntimeProvider candidate |
| Orca | ADE/multi-agent/worktree/candidate evaluation | runtime/provider reference |
| Pi | agent/runtime host | runtime provider/reference |
| OpenCode | open-source coding-agent host | Host Compatibility reference |
| Deep Agents | subagents/filesystem/memory/HITL/skills | role packs, offload, handoff patterns |
| Hermes Agent | agent runtime, skills, routines, compression | context/role patterns; no runtime cloning |
| Odysseus | workspace/runtime/UI/local services | dashboard/host-fit inspiration; no required server |

## Providers / engines

| Reference | Capability | SotuRail decision |
| --- | --- | --- |
| Graphify | code graph / relationships | StructuralProvider candidate + benchmark |
| CodeGraph | structural code intelligence | StructuralProvider candidate + benchmark |
| codebase-memory-mcp | MCP + structural/code-memory engine | high-priority StructuralProvider candidate |
| code-review-graph | impact/review graph | specialized StructuralProvider candidate |
| Memtrace | temporal structural memory / co-change | temporal provider/reference |
| code-graph-rag | graph/RAG/runtime tracing | provider/reference; too heavy for mandatory core |
| Headroom | context transform/compression | ContextTransformProvider candidate |
| turbovec | vector retrieval | VectorIndexProvider candidate after benchmark |
| Nango | API/OAuth integration broker | IntegrationBrokerProvider candidate |
| Serena | LSP/symbol intelligence | structural/LSP reference/provider possibility |
| Tree-sitter | syntax parsing | deterministic program-structure reference |

## Services / MCP / registries

| Reference | Pattern | SotuRail decision |
| --- | --- | --- |
| Context7 / official docs | version-matched dependency documentation | DependencyDocsProvider |
| Microsoft AGT MCP Security Gateway | governed MCP/tool interception | governance/provider reference |
| TensorBlock MCP catalog | capability discovery | RegistryProvider research; discovery != trust |
| Glama / punkpeye MCP catalog | MCP discovery/ecosystem | RegistryProvider research; discovery != trust |
| Composio | tools/providers integration ecosystem | compatibility/manifests, not marketplace cloning |
| MCP Host Universal | general MCP host boundary | keep SotuRail capability surface narrow and governed |

## Standards / interchange

| Reference | Pattern | SotuRail decision |
| --- | --- | --- |
| MCP | tools/resources/prompts boundary | implemented typed adapter |
| Agent Skills / SKILL.md | portable procedures with progressive disclosure | v1.6 primary agent-facing workflow surface |
| OKF | knowledge interchange | future import/export standard |
| Microsoft ACS | authority/control specification | GovernanceProvider / Authority Gate reference |
| Agent Governance Toolkit (AGT) | agent governance controls | optional provider after verified upstream contract |

## Context / retrieval / benchmark references

| Reference | Pattern | SotuRail decision |
| --- | --- | --- |
| RTK | CLI output reduction | benchmark; payload savings != task savings |
| LeanCTX | local context engineering, recovery, budgets | benchmark + architecture reference |
| Repomix | repo packaging/token budget | benchmark/reference |
| Aider | repo-map relevance | retrieval reference |
| Sourcegraph/Cody | hybrid search/code intelligence | retrieval reference |
| Graphify / CodeGraph / Memtrace | structural retrieval | benchmark + provider candidates |
| Headroom | transform/compression | benchmark + provider candidate |
| SQLite/FTS5 | local lexical index | optional rebuildable cache/index |
| Secretlint | secret scanning | security reference |

## Governance / workflow / evidence references

| Reference | Pattern | SotuRail decision |
| --- | --- | --- |
| Raven Stack | runtime test evidence over model self-judgment | Verification Engine influence |
| Agentic Inbox | explicit approval before external side effects | side-effect lifecycle influence |
| TradingAgents | decision -> outcome feedback | Outcome Ledger influence |
| Flowsint | enrichment + provenance | EnrichmentProvider pattern |
| spec-driven workflows | intent/spec -> implementation -> verification | Change Contract influence |
| API AI Crafter | plan-first, declared file sets, typed outputs | structured planning influence |
| claude-mega-brain | structured durable knowledge | Context Spine / knowledge reference |
| QuantMind | ingest once -> structure -> query repeatedly | knowledge/retrieval reference |
| Agent-Reach | capability health/fallback/doctor | provider health/reference |
| Feynman-style provenance | sidecars / verification status | evidence/provenance influence |
| OpenTracy | propose/eval/approve/apply, trace/ledger | governance/evolution influence |
| qa-ai-agent | tests/datasets/traces/CI | Agent QA influence |

## Media / document / product references

| Reference | Pattern | SotuRail decision |
| --- | --- | --- |
| mcp-youtube-transcriber | transcript ingest | optional MediaKnowledgeProvider |
| claude-video | video/context extraction | optional media provider/reference |
| LibreChat | agent/chat UI | future Run/Governance Console UX reference |
| OfficeCLI | office artifact automation | possible future ArtifactExporter, not core |
| MoneyPrinterTurbo | media pipeline | reference only / not core |
| VoxCPM | audio/media capability | reference only / optional provider |
| Fincept | vertical financial product | domain reference only; no core/vendor coupling |
| Flowsint | OSINT graph/enrichment | optional enrichment pattern |

## Do not incorporate as core

| Reference | Reason |
| --- | --- |
| Desktop Commander MCP | broad/unrestricted capability surface |
| OmniRoute / 9Router-style provider routing | SotuRail should not become model traffic proxy/gateway |
| Pake | packaging concern outside core |
| RxDB | unnecessary default complexity versus local canonical artifacts |
| large MCP catalogs | discovery ecosystem, not trust/runtime core |
| full browser automation frameworks | different product boundary |
| full media pipelines | different product boundary |
| MoneyPrinterTurbo / VoxCPM | media vertical/runtime weight |
| Fincept | vertical domain scope |
| OfficeCLI | artifact automation beyond current core |

## Research-only / radar

- awesome-agentic-ai;
- awesome-llm-apps;
- other curated lists used only to discover candidates.

A curated list is never evidence that a project is suitable for integration.

## v1.6 architectural consequence

The cumulative research no longer implies that SotuRail should implement one parser/engine per idea.

Instead:

```text
portable Skill
     |
canonical capability
     |
+----+--------------------------+
|                               |
native proof/fact tool       optional provider
|                               |
+--------------+----------------+
               |
        Semantic Worker
               |
        candidate artifact
               |
SotuRail provenance/evidence/readiness
```

This keeps SotuRail usable by many agents, projects, stacks and human languages without replacing those agents with an ever-growing hardcoded semantic engine.

## v1.6 implementation research log

Verdicts: `OBSERVED` (read primary docs/code), `BENCHMARKED`, `ADOPT`, `ADAPT`, `PROVIDER`, `REFERENCE_ONLY`, `REJECT`. README/marketing claims alone never count as observed behavior.

| Date | Source | Observation | Verdict | Applied in |
|---|---|---|---|---|
| 2026-10-04 | [Agent Skills specification](https://agentskills.io/specification) | `name` 1–64 chars `a-z0-9` + single hyphens, must match directory; `description` ≤ 1024; optional `license`, `compatibility` (≤ 500), `metadata` (string→string), experimental `allowed-tools`; metadata ~100 tokens, body < 5000 tokens / < 500 lines; references one level deep | OBSERVED, ADOPT | `skill-model.ts` validation; capability bindings in `metadata.soturail-uses` instead of a private sidecar |
| 2026-10-04 | [Claude Code skills docs](https://code.claude.com/docs/en/skills) | project skills at `.claude/skills/<name>/SKILL.md`; `.agents/skills` is not read | OBSERVED | host adapter projection (CP5) |
| 2026-10-04 | [Codex skills docs](https://learn.chatgpt.com/docs/build-skills) | repository skills at `.agents/skills` (cwd, parents, repo root); optional `agents/openai.yaml` UI/invocation metadata | OBSERVED | host adapter projection (CP5); `openai.yaml` not generated |
| 2026-10-04 | [Cursor skills docs](https://cursor.com/docs/context/skills) | loads `.agents/skills`, `.cursor/skills`, and for compatibility `.claude/skills`, `.codex/skills` | OBSERVED | host adapter projection (CP5) |
| 2026-10-04 | [Gemini CLI skills docs](https://geminicli.com/docs/cli/skills/) | workspace skills at `.gemini/skills` or `.agents/skills` alias (alias takes precedence) | OBSERVED | host adapter projection (CP5) |
| 2026-10-04 | Kimi and other hosts | no primary documentation of native Agent Skills loading was verified | — | generic portable fallback only |

## Review of 2026-12-24

Versions, dates, licenses and archive status come from the GitHub API on this day. Behavior was checked only where the text says so or links a source; the other decisions rest on scope. Nothing here was installed or measured against SotuRail, so no row is a claim that one is better.

Two studies matter more than any tool. [Gloaguen et al.](https://arxiv.org/abs/2602.11988) (revised 2026-09-29) found that repository context files do not generally improve task success and raise cost by more than 20%; instructions are followed, but overviews do not help. [Lulla et al.](https://arxiv.org/abs/2601.20404) measured shorter runs and 17% fewer output tokens with `AGENTS.md` on 124 pull requests, without a change in completion. Both agree with our pilot on success. Decision: keep instructions short, state only what an agent cannot find out, and do not push it to use SotuRail.

### Coding agents (hosts)

| Reference | Version and date | License | Relevance and decision |
|---|---|---|---|
| [Claude Code](https://github.com/anthropics/claude-code) | 2.1.358, 2026-12-24 | proprietary | Supported host. Selects a Skill only by its description, and shortens the list when it exceeds [1% of the context window](https://code.claude.com/docs/en/skills). Hooks run without the model choosing them, so they are the reliable integration. |
| [Codex](https://github.com/openai/codex) | 0.180.0, 2026-12-23 | Apache-2.0 | Supported host. The only one that uses SotuRail by itself in our runs. |
| [Gemini CLI](https://github.com/google-gemini/gemini-cli) | 0.74.1, 2026-12-17 | Apache-2.0 | Export and adapter; not run in a real host. |
| Cursor, Antigravity | closed source, not checked | — | Export only; not run. |
| [OpenCode](https://github.com/anomalyco/opencode) | 2.6.7, 2026-12-22 | MIT | Generic export. |
| [GitHub Copilot CLI](https://github.com/github/copilot-cli) | 1.0.129, 2026-12-18 | see repository | No adapter; reads `AGENTS.md`-style files. Add when a user asks. |
| [OpenHands](https://github.com/OpenHands/OpenHands) | 1.60.0, 2026-12-24 | MIT | Another agent runtime; not integrated. |
| [SWE-agent](https://github.com/SWE-agent/SWE-agent) | 1.1.0, 2025-05-22 | MIT | Research reference. |
| [Aider](https://github.com/Aider-AI/aider) | 0.86.0, 2025-08-09 | Apache-2.0 | Last commit May 2026. Repository map idea already absorbed. |
| [Continue, Cline](https://github.com/continuedev/continue) | 2.0.0, 2026-06-19 (Continue); 4.1.30, 2026-12-16 (Cline) | Apache-2.0 | Generic export; no request for an adapter. |
| [Roo Code](https://github.com/RooCodeInc/Roo-Code) | 3.54.0, 2026-05-15 | Apache-2.0 | **Archived.** Do not add an adapter. |

### Interchange

| Reference | Version and date | License | Relevance and decision |
|---|---|---|---|
| [Agent Skills](https://github.com/agentskills/agentskills) | no releases; changed 2026-11-04 | Apache-2.0 | Adopted. The limits we validate match the current specification. |
| [MCP](https://github.com/modelcontextprotocol/modelcontextprotocol) | 2026-07-28 | see repository | Adopted. The [new version](https://modelcontextprotocol.io/specification/2026-07-28/changelog) has no handshake; our server answers it and the older one (tested over stdio). |
| [OpenTelemetry GenAI](https://github.com/open-telemetry/semantic-conventions-genai) | 0.1.0, 2026-11-21 | Apache-2.0 | Now a separate repository at 0.x. Too early to export; no consumer. |
| [OpenInference](https://github.com/Arize-ai/openinference) | active | Apache-2.0 | Same. |

### Agent frameworks

| Reference | Version and date | License | Relevance and decision |
|---|---|---|---|
| [LangGraph, Deep Agents](https://github.com/langchain-ai/deepagents) | 1.3.6 and 0.7.56, December 2026 | MIT | Runtimes. SotuRail is used by an agent, it does not run one. |
| [PydanticAI](https://github.com/pydantic/pydantic-ai) | 2.84.0, 2026-12-22 | MIT | Same. |
| [AutoGen](https://github.com/microsoft/autogen) | 0.7.5, 2025-09-30 | CC-BY-4.0 (docs) | **Archived**; Microsoft continues with Agent Framework. |
| [Microsoft Agent Framework](https://github.com/microsoft/agent-framework) | 1.29.0, 2026-12-18 | MIT | Same as LangGraph. |
| [OpenAI Agents SDK](https://github.com/openai/openai-agents-python) | 0.30.0, 2026-12-24 | MIT | Same. |
| [Semantic Kernel](https://github.com/microsoft/semantic-kernel) | 1.48.0, 2026-12-08 | MIT | Same. |
| [DSPy](https://github.com/stanfordnlp/dspy) | 3.5.1, 2026-12-18 | MIT | Prompt optimization; needs a model in the loop. Rejected for the core. |

### Specification and workflow

| Reference | Version and date | License | Relevance and decision |
|---|---|---|---|
| [OpenSpec](https://github.com/Fission-AI/OpenSpec) | 2.4.2, 2026-12-21 | MIT | Ahead of `soturail spec` as a specification workflow. Do not expand ours; a Change Contract can cite its files. |
| [Spec Kit](https://github.com/github/spec-kit) | 1.5.1, 2026-12-15 | MIT | Same. |
| [BMAD](https://github.com/bmad-code-org/BMAD-METHOD) | 7.3.0, 2026-12-23 | see repository | Fixed methodology; contrary to proportional process. |
| [Superpowers](https://github.com/obra/superpowers) | 7.1.0, 2026-12-12 | MIT | Skills for process. Complements ours; no dependency. |
| [Task Master](https://github.com/eyaltoledano/claude-task-master) | 0.43.1, 2026-03-31 | see repository | Task lists; hosts have their own. |
| [Beads](https://github.com/gastownhall/beads) | 1.4.2, 2026-12-21 | MIT | Issue memory for agents; outside the scope. |

### Context and code

| Reference | Version and date | License | Relevance and decision |
|---|---|---|---|
| [RTK](https://github.com/rtk-ai/rtk) | 1.4.0, 2026-12-16 | Apache-2.0 | Closest to `soturail run`. Its README shows a hook that rewrites commands, so the agent does not have to choose it, failures kept with their assertion, and a way to recall the full output. Ahead in filters and adoption. Ours adds the link between a run and the workspace. No direct comparison was run. |
| [Context7](https://github.com/upstash/context7) | 4.9.19, 2026-12-22 | MIT | Online documentation. `deps docs` answers offline from the installed version. Possible provider. |
| [Serena](https://github.com/oraios/serena) | 2.1.0, 2026-10-19 | see repository | Symbols through language servers. First candidate for `StructuralProvider` if its gate passes. |
| [Repomix](https://github.com/yamadashy/repomix) | 1.19.0, 2026-11-08 | MIT | Packs a repository; contrary to selecting context. |

### Evaluation

| Reference | Version and date | License | Relevance and decision |
|---|---|---|---|
| [Inspect AI](https://github.com/UKGovernmentBEIS/inspect_ai) | 0.3.298, 2026-12-16 | MIT | Best candidate if our harness has to grow. Today it is small and has oracle controls, so no change. |
| [Promptfoo, DeepEval](https://github.com/promptfoo/promptfoo) | 0.128.0, 2026-12-13 and 4.2.4, 2026-09-22 | MIT, Apache-2.0 | For prompts and model output, not changes in a repository. |
| [Phoenix, Langfuse, Braintrust](https://github.com/langfuse/langfuse) | active (Braintrust closed, not checked) | see repository | Hosted or server observability; contrary to local first. |
| [SWE-bench](https://github.com/SWE-bench/SWE-bench) | no releases; changed 2026-09-18 | MIT | Larger tasks for the next experiment; high model cost. |
| [Terminal-Bench](https://github.com/harbor-framework/terminal-bench-1) | no releases; changed 2026-07-11 | Apache-2.0 | Moved to the Harbor project. Same use. |

### Supply chain and policy

| Reference | Version and date | License | Relevance and decision |
|---|---|---|---|
| [SLSA, in-toto](https://github.com/slsa-framework/slsa) | attestation 1.2.0, 2026-03-18 | see repository | Used through GitHub attestations. Led to separating the signing job. |
| [Sigstore](https://github.com/sigstore/cosign) | 3.1.7, 2026-12-17 | Apache-2.0 | Used through GitHub attestations. Local receipts are not signed; see the threat model. |
| [OPA, Cedar](https://github.com/open-policy-agent/opa) | 1.23.3 and 4.16.0, December 2026 | Apache-2.0 | Policy engines. The present rules fit in code; an engine would add weight. |
| [Dagger](https://github.com/dagger/dagger) | 1.0.0, 2026-12-21 | Apache-2.0 | Portable CI; GitHub Actions is enough. |
| NIST SSDF | SP 800-218, not read again | public | Reference for the release checklist. |

## Second review of 2026-12-24

Sources and code were read; nothing was installed. "Authors" marks a study by the authors of the method.

### Does it help agents?

| Subject | Study | Result |
|---|---|---|
| Code graph through MCP | [mcpbr](https://zenodo.org/records/18627369), preprint, 500 SWE-bench Verified tasks | 15% cheaper, but resolution fell from 49.8% to 42.4% |
| Graph to choose tests | [TDAD](https://arxiv.org/abs/2603.17973), authors, 125 tasks | Regressions fell from 6.1% to 1.8%; instructions to follow TDD alone raised them |
| Graph to find files | [ServiceExplorer](https://arxiv.org/abs/2611.17388), authors, 100 pull requests | Better localization; task success was not measured |
| Shorter command output | [JetBrains on RTK](https://blog.jetbrains.com/ai/2026/07/rtk-claude-code-token-savings/), version 0.43 | No token saving, slightly higher cost |
| Shorter command output | [Token Reduction Is Not Cost Reduction](https://arxiv.org/abs/2607.12161) | 38% fewer output tokens, 7% higher cost, fewer correct patches when aggressive |
| Skills | [SWE-Skills-Bench](https://arxiv.org/abs/2603.15401), 49 Skills | 39 of 49 changed nothing |
| Skills | [SkillsBench](https://arxiv.org/abs/2602.12670), 87 tasks | +16.6 points; small Skills beat large bundles |
| Memory | [VibeMemBench](https://arxiv.org/abs/2609.23570), 111 tasks | 11 of 12 combinations did not beat no memory; verified experience helped a little |

Decisions: no code graph; `soturail run` is presented as evidence, not as token saving; Skills stay few and small; memory is tied to its source.

### Tools

| Tool | Version and license | Note |
|---|---|---|
| [code-review-graph](https://github.com/tirth8205/code-review-graph) | 2.4.0.1, MIT | Impact in one command, many languages |
| [fallow](https://github.com/fallow-rs/fallow), [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) | 4.0.1 and 18.9.1, MIT | Impact for TypeScript and JavaScript. First candidates if the structural question opens again |
| [Serena](https://github.com/oraios/serena) | 2.1.0, GPL-3.0 | No single command, and a usage ping at start. No longer the first candidate |
| [CodeGraph](https://github.com/colbymchenry/codegraph), [LeanCTX](https://github.com/yvgude/lean-ctx), [Headroom](https://github.com/headroomlabs-ai/headroom) | active | Telemetry is on by default |
| [Context7](https://context7.com/docs/api-guide) | 4.9.19, client MIT | A version that is not indexed becomes the closest one. This is why `deps fetch` goes to the registry |

### Formats and hosts

- **ATIF:** 1.8 is in use, and [2.0 is a draft](https://github.com/harbor-framework/harbor/blob/main/rfcs/0004-trajectory-format-v2.md) in another file format. **in-toto [test-result](https://github.com/in-toto/attestation/blob/main/spec/predicates/test-result.md)** fits our receipts best, but no user of it was found. No exporter for now.
- **AGT and ACS:** no stable contract yet; see the [reconciliation](../audits/2026-12-24-roadmap-reconciliation.md).
- **Claude Code:** MCP Skills are generally available since 2.1.353. A failed command with more than about 10,000 characters is [cut without a path to the rest](https://code.claude.com/docs/en/tools-reference); this is where `soturail run` still adds something. `/goal` judges from the conversation and runs nothing.

## Traceability

For current architectural decisions see:

- [Provider Architecture](../architecture/provider-architecture.md)
- [Agent-Native Semantic Architecture](../architecture/agent-native-semantic-architecture.md)
- [Verified Control Plane Tracker](../roadmap/verified-control-plane-implementation-tracker.md)
- [Roadmap](../../ROADMAP.md)
