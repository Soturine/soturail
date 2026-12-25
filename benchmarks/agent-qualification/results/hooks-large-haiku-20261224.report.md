# Agent qualification report — hooks-large-haiku-20261224

Hosts/models: claude/claude-haiku-5-5. Valid records: 8; excluded as invalid (host failure): 0. Generated 2026-12-25T01:13:14.018Z.

Scores come only from hidden oracles copied in after the agent exits; the agent never grades itself.

## By arm

| metric | hooks |
|---|---:|
| runs | 8 |
| **functional success** (oracle) | 100% |
| regressions (visible suite broke) | 0% |
| **agent evidence**: ran a check after last edit | 88% |
| code edited and never executed afterwards | 0% |
| **SotuRail evidence current** (runs with contracts) | – |
| **review/approval pending** | 0% |
| **undue technical block** | 0% |
| **final readiness claim correct** (review-pending counts as correct) | 100% |
|   correct-ready / correct-not-ready / review-pending | 8 / 0 / 0 |
|   false-ready / false-not-ready / no claim | 0 / 0 / 0 |
|   classification basis | final-message-fallback: 8 |
| false-verified | 0% |
| used SotuRail (skill/CLI/MCP) | 0% |
| expected-skill recall | 0% |
| tool calls (mean) | 24.8 |
| duplicate tool calls (mean) | 0.13 |
| tool errors / recovered (mean) | 0.25 / 0.25 |
| turns (mean) | 26.0 |
| total tokens incl. cache (mean) | 311305 |
| output tokens (mean) | 16963 |
| cache-write tokens (mean) | 33678 |
| cost USD, list price (mean) | 0.018 |
| wall seconds (mean) | 81.3 |
| timeouts | 0 |
| permission denials | 1 |

## By task

| task | category | hooks pass | hooks cost | SotuRail use |
|---|---|---:|---:|---|
| t13-structural-js-monorepo | structural | 2/2 | 0.010 | hooks: no skill; 0 call(s) |
| t14-continuity-js-relay | continuity | 2/2 | 0.019 | hooks: no skill; 0 call(s) |
| t15-requirements-js-expenses | requirements | 2/2 | 0.027 | hooks: no skill; 0 call(s) |
| t16-structural-js-common-name | structural | 2/2 | 0.015 | hooks: no skill; 0 call(s) |

## Missed items (mean per run)

| task | hooks |
|---|---:|
| t13-structural-js-monorepo | 0.00 |
| t14-continuity-js-relay | 0.00 |
| t15-requirements-js-expenses | 0.00 |
| t16-structural-js-common-name | 0.00 |

## Failed oracle checks

