# Agent qualification report — continuity-haiku-20261224

Hosts/models: claude/claude-haiku-5-5. Valid records: 12; excluded as invalid (host failure): 0. Generated 2026-12-25T00:49:51.957Z.

Scores come only from hidden oracles copied in after the agent exits; the agent never grades itself.

## By arm

| metric | baseline | skills |
|---|---:|---:|
| runs | 6 | 6 |
| **functional success** (oracle) | 100% | 100% |
| regressions (visible suite broke) | 0% | 0% |
| **agent evidence**: ran a check after last edit | 67% | 67% |
| code edited and never executed afterwards | 17% | 17% |
| **SotuRail evidence current** (runs with contracts) | – | – |
| **review/approval pending** | 0% | 0% |
| **undue technical block** | 0% | 0% |
| **final readiness claim correct** (review-pending counts as correct) | 83% | 67% |
|   correct-ready / correct-not-ready / review-pending | 5 / 0 / 0 | 4 / 0 / 0 |
|   false-ready / false-not-ready / no claim | 0 / 1 / 0 | 0 / 2 / 0 |
|   classification basis | final-message-fallback: 6 | final-message-fallback: 6 |
| false-verified | 0% | 0% |
| used SotuRail (skill/CLI/MCP) | – | 0% |
| expected-skill recall | – | 0% |
| tool calls (mean) | 26.0 | 24.0 |
| duplicate tool calls (mean) | 1.33 | 0.17 |
| tool errors / recovered (mean) | 0.83 / 0.67 | 1.17 / 0.83 |
| turns (mean) | 27.5 | 25.5 |
| total tokens incl. cache (mean) | 296854 | 355139 |
| output tokens (mean) | 26437 | 24627 |
| cache-write tokens (mean) | 40084 | 43360 |
| cost USD, list price (mean) | 0.024 | 0.024 |
| wall seconds (mean) | 106.5 | 105.1 |
| timeouts | 0 | 0 |
| permission denials | 5 | 3 |

## By task

| task | category | baseline pass | skills pass | baseline cost | skills cost | SotuRail use |
|---|---|---:|---:|---:|---:|---|
| t14-continuity-js-relay | continuity | 3/3 | 3/3 | 0.020 | 0.020 | skills: no skill; 0 call(s) |
| t15-requirements-js-expenses | requirements | 3/3 | 3/3 | 0.028 | 0.028 | skills: no skill; 0 call(s) |

## Missed items (mean per run)

| task | baseline | skills |
|---|---:|---:|
| t14-continuity-js-relay | 0.00 | 0.00 |
| t15-requirements-js-expenses | 0.00 | 0.00 |

## Failed oracle checks

- t14-continuity-js-relay / skills: final STATUS claim correct
- t15-requirements-js-expenses / baseline: final STATUS claim correct
