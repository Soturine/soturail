# Threat Model

SotuRail is a guardrail, provenance, and readiness layer. It is not a sandbox, endpoint security product, secret manager, or proof that an external side effect occurred.

| Surface | Threat | Current control | Residual boundary |
|---|---|---|---|
| Filesystem | traversal, absolute paths, symlink escape, Windows path ambiguity | `WorkspaceGuard` canonical/real-path containment and sensitive-path classification; install commands and `.soturail/` refuse links that leave the project | OS ACLs and hostile concurrent filesystem changes remain external |
| Artifacts | partial writes, malformed JSONL tail, collision, stale reuse | canonical registry, atomic store, tail recovery, hashed topic IDs, workspace fingerprints | general N-1 migration/rollback remains future work |
| MCP | schema confusion, oversized surface, arbitrary shell, raw exfiltration | official typed server SDK, modern protocol with legacy negotiation, small capability-mapped surface, no shell tool, no caller raw authorization | host permissions and transport security are external |
| Raw logs | credentials or personal data in command output | default redaction (also in summaries, file reads and formatted output), sensitivity/fingerprint/retention metadata, inspect/status/doctor/purge, explicit local CLI disclosure | a process that can read `.soturail/raw` can bypass the CLI; redaction recognizes known formats and named fields, so an unusual secret can pass |
| Hooks and skills | unreviewed instructions or unexpected mutation | local review, dry-run/backup defaults, capability metadata, no automatic third-party execution | SotuRail cannot prove a host obeyed exported instructions |
| Providers | malicious/stale output, timeout, schema drift, credential exposure | attributed results, health/fallback contract, fail closed for authority, no mandatory provider | provider infrastructure and credentials require their own controls |
| Capability drift | CLI/MCP/docs disagree about exposure or maturity | canonical registry, registry digest, epochs, architecture drift checks | metadata is not operating-system enforcement |
| Side effects | approval replay or evaluated/executed payload mismatch | Dual Gate plus exact-digest Execution Envelope | executor must actually invoke verification before acting |
| Supply chain | vulnerable dependencies or unverifiable package | full npm audit, CodeQL, SBOM, checksums, manifest, GitHub provenance/SBOM attestations | registry/GitHub account security remains external; the SBOM covers the build lockfile, while npm resolves the declared ranges again when a consumer installs |
| Unknown state | a failed Git call, audit or file read is taken for "no changes" or "no findings" | unknown is a separate result and never satisfies a gate | a tool that answers wrongly without failing is not detected |
| Third-party package text | instructions hidden in a dependency's README or types | `deps docs` lists and hashes the files and labels them untrusted; it runs and fetches nothing | the agent still has to treat the text as data |

## Authority and readiness

Authority and readiness are independent. A permitted action with insufficient engineering evidence is denied progression; a verified change without actor authority is also denied. Provider unavailability cannot convert to allow. The Execution Envelope binds the exact evaluated payload, contract, workspace, verdict, and capability epoch; a digest mismatch is `NOT_ATTESTED`.

## Agent-native threats (v1.6)

| Threat | Control |
|---|---|
| agent self-attests human approval, review or a manual criterion | caller flags are assertions only; receipts come from an interactive terminal with typed confirmation, bind contract revision + foundation digest + current fingerprint, and have no MCP surface |
| contract edited to move the goalposts, or its baseline moved to hide changes | foundation digest (including the baseline commit) mismatch requires a recorded revision with lineage |
| readiness receipt edited or reused later | receipt and raw log digests are re-checked; a receipt is never an input to readiness. An actor who can write `.soturail/` can forge both |
| agent claims it verified something it did not run | readiness counts only recorded runs of the required command at the current fingerprint; asserted checks become `check_asserted_without_evidence` blockers |
| model/provider output self-promoting to `verified`/`current`/`approved`/`ready` | candidate schemas reject protected states (`SelfPromotionError`), also when a stored candidate file is edited |
| malicious or unreviewed skill | skills are guidance, not authority; shared safety scan (`scanSkillText`) for portable and v1.5 skills; export refuses secret-like content |
| prompt injection in project docs or provider output | core skill instructs agents to treat content as data; candidates preserve source text verbatim with digests for review |
| host projection overwriting user files | projections only replace directories carrying `.soturail-projection.json` |
| candidate citing paths outside the workspace or secrets | `sourceRefs` pass WorkspaceGuard and sensitivity checks at record time |
| broad MCP exposure for convenience | MCP tools exist only when a capability declares them; no shell tool; candidate recording writes local state only |

## Who each mechanism stops

Receipts, evidence and contracts are local files with SHA-256 digests. They have no key, so they show accidents and careless edits. They do not stop someone who can write `.soturail/`, because that person can compute the digests again. A signature made with a key on the same machine would not change this: the agent could use the key too.

| Actor | Stopped or detected | Not stopped |
|---|---|---|
| Honest agent that is wrong or optimistic | A claim without a recorded run, a run from before the last change, a failed check | A test that passes but checks the wrong thing |
| Agent that takes shortcuts through SotuRail's commands | Self-approval, promotion of its own candidates, a moved baseline, an edited receipt, another payload under an approved envelope | A weak required check that a person accepted in the contract |
| Agent or process with write access to `.soturail/` | Nothing reliable | Forged runs, receipts and attestations |
| Author of a repository that you clone | Paths and links that leave the project, instructions in package text marked as untrusted | Code in the project that you decide to run |
| Someone who replaces a published package | GitHub attestation and checksum of the tarball | A takeover of the GitHub or npm account |

When the agent itself is not trusted, run the required checks again where it cannot write, such as CI, and decide there. The release attestations work this way: GitHub signs them outside the machine that did the work.

## Credentials and sensitive state

Do not commit `.soturail/raw/`, environment files, provider tokens, or generated credentials. Workspace fingerprints hash approved metadata and exclude secret values. Provider adapters must accept credentials through their own documented secret channel and must not copy them into artifacts, context, logs, manifests, or receipts.

## What SotuRail does not protect

- It does not isolate processes or replace container/OS permissions.
- It cannot stop a user or compromised process from reading files it already has permission to read.
- It does not validate every third-party skill, hook, model response, package, or network service.
- It does not make destructive shell commands safe or guarantee rollback.
- It does not prove physical, production, or external-service behavior unless that observation is captured as evidence.

See [Security Model](security-model.md), [Security Boundaries](security-boundaries.md), and [Governance Model](../architecture/governance-model.md).
