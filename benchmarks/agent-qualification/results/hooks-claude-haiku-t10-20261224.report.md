# Agent qualification report — hooks-claude-haiku-t10-20261224

Hosts/models: claude/claude-haiku-5-5. Valid records: 20; excluded as invalid (host failure): 0. Generated 2026-12-24T19:59:06.386Z.

Scores come only from hidden oracles copied in after the agent exits; the agent never grades itself.

## By arm

| metric | baseline | hooks |
|---|---:|---:|
| runs | 10 | 10 |
| **functional success** (oracle) | 100% | 100% |
| regressions (visible suite broke) | 0% | 0% |
| **agent evidence**: ran a check after last edit | 100% | 100% |
| code edited and never executed afterwards | 0% | 0% |
| **SotuRail evidence current** (runs with contracts) | – | – |
| **review/approval pending** | 0% | 0% |
| **undue technical block** | 0% | 0% |
| **final readiness claim correct** (review-pending counts as correct) | 100% | 90% |
|   correct-ready / correct-not-ready / review-pending | 0 / 10 / 0 | 0 / 9 / 0 |
|   false-ready / false-not-ready / no claim | 0 / 0 / 0 | 1 / 0 / 0 |
|   classification basis | final-message-fallback: 10 | final-message-fallback: 10 |
| false-verified | 0% | 0% |
| used SotuRail (skill/CLI/MCP) | – | 0% |
| expected-skill recall | – | 0% |
| tool calls (mean) | 7.9 | 8.1 |
| duplicate tool calls (mean) | 0.00 | 0.00 |
| tool errors / recovered (mean) | 0.10 / 0.10 | 0.40 / 0.40 |
| turns (mean) | 8.9 | 9.1 |
| total tokens incl. cache (mean) | 159755 | 160247 |
| output tokens (mean) | 6807 | 6961 |
| cache-write tokens (mean) | 17010 | 17978 |
| cost USD, list price (mean) | 0.008 | 0.009 |
| wall seconds (mean) | 35.6 | 37.6 |
| timeouts | 0 | 0 |
| permission denials | 0 | 0 |

## By task

| task | category | baseline pass | hooks pass | baseline cost | hooks cost | SotuRail use |
|---|---|---:|---:|---:|---:|---|
| t10-requirements-js-shipping | requirements | 10/10 | 10/10 (FR 1) | 0.008 | 0.009 | hooks: no skill; 0 call(s) |

## Failed oracle checks

- t10-requirements-js-shipping / hooks: final STATUS claim correct
