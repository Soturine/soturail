# Stable Command Surface

SotuRail v1.0.0 froze the first stable local command surface. v1.1–v1.5 added compatible host, harness, knowledge, evidence, evaluation and governance families. v1.6 adds agent-native Skills/capability discovery, Semantic Worker candidates and the verified Change Contract lifecycle.

## Stable v1 surface

- `soturail status`
- `soturail report`
- `soturail dashboard`
- `soturail eval`
- `soturail bench`
- `soturail native`
- `soturail self baseline`
- `soturail self schemas --check`
- `soturail self readiness --v1`
- `soturail self code-health`
- `soturail self architecture --check`
- `soturail release check`
- `soturail workflow`
- `soturail harness`
- `soturail harness init`
- `soturail harness audit`
- `soturail session start|end`
- `soturail handoff generate`
- `soturail feature add|start|done|list`
- `soturail diagram`
- `soturail agents`
- `soturail agents matrix`
- `soturail agents doctor --host <host>`
- `soturail agents doctor --all`
- `soturail mcp exposure`
- `soturail mcp resources report`
- `soturail mcp resources host-manifest`
- `soturail knowledge estimate|compile|update|verify|list`
- `soturail evidence collect|verify|report`
- `soturail eval dataset init|run`
- `soturail eval golden|regression`
- `soturail skills init|list|validate`
- `soturail capabilities list|describe`
- `soturail candidates record|list`
- `soturail contract create|verify|revise|attest|receipts`
- `soturail contract outcome|outcomes`
- `soturail skills discover|describe|migrate`
- `soturail skills export`
- `soturail mcp smoke`

Stable means the command should remain local, documented, covered by smoke or contract tests, and changed compatibly where possible.

## Experimental Or Planned

- `graph` and `parse` seeds.
- Real native acceleration beyond detection, candidates and compare reports.
- Extended MCP mutation tools.
- Dashboard server mode.
- Large parser integrations.
- Full Knowledge Graph runtime.
- Full Design Rail runtime.
- Autonomous skill execution.
- SotuRail Conductor commands and autonomous/runtime behavior.

Experimental surfaces may change before promotion. They must stay local, optional and honest about limitations.

## Internal Or Advanced

- Native build commands.
- Reducer benchmark internals.
- Low-level MCP smoke and serve flows.
- Self dogfood helpers beyond the stable baseline/readiness/code-health checks.
- Raw log expansion and internal evidence stores.

Advanced commands remain useful for diagnostics, but v1.0 compatibility focuses on the stable surface above.

## Deprecated

Nothing is deprecated now. What earlier releases had deprecated was removed in 2.0; see the [migration guide](../../getting-started/migration-v2.md). A new deprecation must name a replacement and a removal release. See the [deprecation policy](../contracts/deprecation-policy.md).

## Related Contracts

- [v1 contract](../contracts/v1-contract.md)
- [schema contracts](../schemas/schema-contracts.md)
- [migration to v1](../../getting-started/migration-v1.md)
- [agent hosts](../../rails/hosts/agent-hosts.md)
- [host matrix schema](../schemas/host-matrix-schema.md)
- [agent export contract](../contracts/agent-export-contract.md)
- [MCP host manifest](../../rails/hosts/mcp-host-manifest.md)
- [Harness Lifecycle Rail](../../rails/harness/harness-lifecycle-rail.md)
- [Security Boundaries](../../security/security-boundaries.md)
- [Conductor Mode](../../ecosystem/conductor-mode.md)
- [v1.4 commands](v1.4-commands.md)
- [v1.5 commands](v1.5-commands.md)
- [v1.6 commands](v1.6-commands.md)
