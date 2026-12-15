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

## Source-level audit: contract authority and historical routing evals

2026-12-15, STATIC_PARTIAL / experiments NOT_RUN.
Inspected `main@2d53a3597ad47fcf54c1bff2a0f19107795619d4`; tree contains 1,512 blobs. Scope is selected control-plane/context/eval source, not full 1,512-file audit. Existing methods must be reconciled rather than layered with another selector.

| Source | Concrete observation | Disposition |
| --- | --- | --- |
| [change-contract.ts:99–166](https://github.com/Soturine/soturail/blob/2d53a3597ad47fcf54c1bff2a0f19107795619d4/src/core/change-contract.ts#L99-L166) | Foundation digest includes intent, risk, decisions, acceptance, required checks, source hashes, scope, lineage and baseline fingerprint. Readiness checks evidence freshness, passed criteria/checks and required runtime/independent/human flags. Dual gate allows only authority + readiness. | Exact identity/authorization is desired. Audit upstream construction of snapshot and evidence, not weaken exact requirements or treat booleans as semantic proof. |
| [context-intelligence.ts:1–120](https://github.com/Soturine/soturail/blob/2d53a3597ad47fcf54c1bff2a0f19107795619d4/src/core/context-intelligence.ts#L1-L120) | Expert and role are finite types; selectContext accepts declared expert/role with lexical fallback; authority string agent-declared if either provided. Items ranked by keyword score, filter positive then limit. | Useful routing hint, not autonomous semantic authority. Investigate partial declaration provenance (one field fallback), false misses and ability to obtain needed evidence beyond fixed routing. Do not infer all experts are unsupported from finite existing public contract. |
| [evaluation-suite.ts:50–126](https://github.com/Soturine/soturail/blob/2d53a3597ad47fcf54c1bff2a0f19107795619d4/src/core/evaluation-suite.ts#L50-L126) | Two historical named suites, fixed local case lists and fixture project, report counts. | Preserve as local conformance/legacy regressions; do not report as measured agent quality without actual host evidence. |
| [evaluation-suite.ts:244–278](https://github.com/Soturine/soturail/blob/2d53a3597ad47fcf54c1bff2a0f19107795619d4/src/core/evaluation-suite.ts#L244-L278) | Reducer asserts summary includes expected substring; router asserts exact expert for seven known queries; role pack checks headings/secrets heuristically. | These are valid checks of declared local behavior, but insufficient for retrieval usefulness, alternate strategies or full preservation. Qualify real agent task outcomes separately. |

### SR-S1 — context selection can be useful without being truth

A mixed research/debug task contains a decisive native error, related code and stale memory with overlapping keywords. A fixed fallback may label it "research" or "code"; both routes can be valid if the actual evidence is recovered and task solved. Compare ordinary host reads, existing rail and candidate with equal context budgets, same task and repo state. Measure critical evidence recall/omissions, stale/wrong-target evidence, actual task success and cost; don't grade exact expert name as semantic quality. Check explicit agent route, partial declaration with fallback, no declaration, novel method and empty lexical matches. Investigate whether current routing receipt misattributes fallback field when only the other is declared. A potential reporting ambiguity, not reproduced defect. Prefer field-specific provenance or existing extension if useful; no closed methodology registry or new mandatory router.

### SR-S2 — preserve trust while allowing alternate implementation

A public invariant is "only an approved effect with current evidence can be applied". Two different tool paths may satisfy it if authority, scope and evidence agree. Foundation changes must be handled under actual revision/supersession policy; baseline-versus-current worktree difference alone is not automatically a blocker (the source explicitly documents that). Test stale evidence, missing criterion, unrelated target, partial verification and denied authority via actual lifecycle snapshot builder, then exact dual gate. Do not permit a new method or semantic worker to grant itself approval. Inspect governance/contract-lifecycle, workspace and artifact/evidence registry owners before changing contract; only new consumer-justified fields.

### SR-S3 — distinguish fixed regression and behavioral eval

Keep the historical local route and reducer tests as exact supported fallback regressions. Add no replacement scorer until actual need. A reducer that retains one expected string while losing a critical failure line can satisfy a shallow substring check; qualify independently with benign summary variations, masked/contradictory logs, error/exit/provenance and authorized raw restoration. If the current suite already detects the issue through other checks, disposition already-met. Compare true effect and task completion, not token count or exact template. Use independent novel fixtures, actual host sessions and controlled budget; host absence is NOT_RUN. Do not install/execute external plugin or create new provider gateway.

### Qualification and ownership

First read AGENTS and current authority, schema, lifecycle, context, eval and benchmark owners; map each potential change to existing #3 scope and any current overlapping PR. Freeze current conformance, reproduce material issue, then compare maintain/minimal repair/delegate/remove alternatives. Exact state/digest/gate tests may be test-first; semantic context utility is empirical. For any extension demonstrate consumer, backwards-compatible CLI/MCP, no sensitive egress, actual persisted artifact and report freshness. Record task, revision, context and evidence scope, actual verdict and costs. No runtime changes. References: [Google behavior testing](https://testing.googleblog.com/2013/08/testing-on-toilet-test-behavior-not.html), [OpenAI skill evals](https://developers.openai.com/blog/eval-skills), [SEI ATAM](https://www.sei.cmu.edu/library/the-architecture-tradeoff-analysis-method/).
