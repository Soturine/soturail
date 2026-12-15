# Adaptive engineering and evaluation review — SotuRail

2026-12-15 | Documentary review / PROPOSED / tests NOT_RUN. Scope: repository entrypoint and open PR metadata; not a full source, runtime or security audit. No change to existing release/requirements.

## Observed baseline
README.md + AGENTS.md: agent-native control plane; semantic worker, Change Contract, workspace fingerprints, authority/readiness, capability metadata and evidence registry.

## Method selection and rationale
Keep contract-first, state-machine and property tests for workspace identity, authorized execution, provenance, invalidation, CLI/MCP parity and release. Use agent-led evals and native tool evidence for task understanding, method choice and capability discovery. Research alternatives only in authorized host; never let the rail become the semantic owner or a model gateway.

## Candidate qualification scenarios
Probe the risk of equating a recorded method with its effectiveness; a new method name must be structurally valid without an enum change. A stale workspace fingerprint, forged receipt, mismatched execution digest and unauthorized raw MCP disclosure must fail; an equally valid alternate method must not fail. Compare bare host vs installed skill vs control plane with matched tasks and record marginal evidence/cost.

## Boundaries and next evidence
Review docs/reference, docs/architecture, docs/security and evals before changing contracts. Preserve existing module/build/typecheck and release checks; isolate deterministic assertions from behavioral rubrics; do not dispatch remote actions or expose shell.

## Adaptive lifecycle decision
Before material discovery, development, audit, correction or promotion inspect actual code, requirements, tests, prior decisions and risk. Compare current approach, alternative approaches (including novel ones), hybrid and simplification/no change. Research up-to-date primary sources when it can change a material decision; record date/version, evidence, fit, cost and limitations; if unavailable or unauthorized say so. No fixed methodology registry, mandatory TDD or indiscriminate removal of deterministic checks. Audit whether tests protect a capability or essential contract; accept alternate valid solutions; preserve approved criteria/frozen regressions, test negative and benign controls, distinguish real execution from mock, and qualify the grader. Reassess when evidence changes. Use the smallest sufficient process; no new dependencies, universal gate or metric-count target. All proposed examples NOT_RUN.

## Research leads (recheck at adoption)
- https://developers.openai.com/blog/eval-skills
- https://openai.com/index/harness-engineering/
- https://csrc.nist.gov/Projects/ssdf

## Worked decision and control-plane qualification (NOT_RUN)

Reconcile with AGENTS.md and owners docs/reference/, docs/security/ and evals/ before adding any representation. Compare current Change Contract/evidence structures with a minimal extension and no change; the semantic worker, not the rail, selects methodology after authorized research. A synthetic task has approved workspace fingerprint W1 and execution digest D1. Valid native tool A or B may satisfy the same capability if authority and output evidence agree; a new method name is not an integrity failure. On workspace change W2, D1 cannot authorize unrelated action; forged receipt or wrong digest fails; unapproved raw disclosure stays denied. Offline inspection must not become external research or an arbitrary shell channel. A reported method is not proof of execution.

Pilot: same host/model and isolated workspace; bare agent, existing SotuRail and candidate, matched task and tool budget. Include legitimate alternate trajectory, stale fingerprint, denial, missing evidence and benign no-op. Record Change Contract, gate disposition, exact execution identity, raw evidence digest, read-back, costs, false accept/refuse and actual side effects. Distinguish native execution from mocked envelope; compare results via current eval registry without creating another. Adopt extension only if real consumer benefits and existing compatibility/security gates pass; preserve release/push authority. [OpenAI skill evals](https://developers.openai.com/blog/eval-skills), [Anthropic grader safeguards](https://www.anthropic.com/research/building-strong-safety-evaluations).
