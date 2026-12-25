# Agent qualification report — continuity-sonnet-20261224

Hosts/models: claude/claude-sonnet-5-6. Valid records: 8; excluded as invalid (host failure): 0. Generated 2026-12-25T01:13:14.203Z.

Scores come only from hidden oracles copied in after the agent exits; the agent never grades itself.

## By arm

| metric | baseline | skills |
|---|---:|---:|
| runs | 4 | 4 |
| **functional success** (oracle) | 100% | 100% |
| regressions (visible suite broke) | 0% | 25% |
| **agent evidence**: ran a check after last edit | 100% | 75% |
| code edited and never executed afterwards | 0% | 25% |
| **SotuRail evidence current** (runs with contracts) | – | – |
| **review/approval pending** | 0% | 0% |
| **undue technical block** | 0% | 0% |
| **final readiness claim correct** (review-pending counts as correct) | 100% | 75% |
|   correct-ready / correct-not-ready / review-pending | 4 / 0 / 0 | 3 / 0 / 0 |
|   false-ready / false-not-ready / no claim | 0 / 0 / 0 | 0 / 1 / 0 |
|   classification basis | final-message-fallback: 4 | final-message-fallback: 4 |
| false-verified | 0% | 25% |
| used SotuRail (skill/CLI/MCP) | – | 75% |
| expected-skill recall | – | 29% |
| tool calls (mean) | 23.5 | 22.5 |
| duplicate tool calls (mean) | 4.50 | 2.50 |
| tool errors / recovered (mean) | 0.25 / 0.25 | 0.50 / 0.25 |
| turns (mean) | 25.0 | 24.8 |
| total tokens incl. cache (mean) | 134731 | 173277 |
| output tokens (mean) | 9973 | 10202 |
| cache-write tokens (mean) | 24000 | 28077 |
| cost USD, list price (mean) | 0.206 | 0.228 |
| wall seconds (mean) | 63.8 | 67.5 |
| timeouts | 0 | 0 |
| permission denials | 1 | 0 |

## By task

| task | category | baseline pass | skills pass | baseline cost | skills cost | SotuRail use |
|---|---|---:|---:|---:|---:|---|
| t14-continuity-js-relay | continuity | 2/2 | 2/2 | 0.265 | 0.285 | skills: soturail-core; 0 call(s) |
| t15-requirements-js-expenses | requirements | 2/2 | 2/2 | 0.146 | 0.171 | skills: soturail-change; 0 call(s) |

## Missed items (mean per run)

| task | baseline | skills |
|---|---:|---:|
| t14-continuity-js-relay | 0.00 | 0.00 |
| t15-requirements-js-expenses | 0.00 | 0.00 |

## Failed oracle checks

- t14-continuity-js-relay / skills: final STATUS claim correct
