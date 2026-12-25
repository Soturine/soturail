# Agent qualification report — structural-haiku-20261224

Hosts/models: claude/claude-haiku-5-5. Valid records: 12; excluded as invalid (host failure): 0. Generated 2026-12-25T01:02:35.778Z.

Scores come only from hidden oracles copied in after the agent exits; the agent never grades itself.

## By arm

| metric | baseline | facts |
|---|---:|---:|
| runs | 6 | 6 |
| **functional success** (oracle) | 100% | 100% |
| regressions (visible suite broke) | 0% | 0% |
| **agent evidence**: ran a check after last edit | 100% | 100% |
| code edited and never executed afterwards | 0% | 0% |
| **SotuRail evidence current** (runs with contracts) | – | – |
| **review/approval pending** | 0% | 0% |
| **undue technical block** | 0% | 0% |
| **final readiness claim correct** (review-pending counts as correct) | 100% | 100% |
|   correct-ready / correct-not-ready / review-pending | 6 / 0 / 0 | 6 / 0 / 0 |
|   false-ready / false-not-ready / no claim | 0 / 0 / 0 | 0 / 0 / 0 |
|   classification basis | final-message-fallback: 6 | final-message-fallback: 6 |
| false-verified | 0% | 0% |
| used SotuRail (skill/CLI/MCP) | – | – |
| expected-skill recall | – | – |
| tool calls (mean) | 33.2 | 27.3 |
| duplicate tool calls (mean) | 0.00 | 0.00 |
| tool errors / recovered (mean) | 0.67 / 0.67 | 0.67 / 0.50 |
| turns (mean) | 34.2 | 28.3 |
| total tokens incl. cache (mean) | 283794 | 190339 |
| output tokens (mean) | 11006 | 8003 |
| cache-write tokens (mean) | 26126 | 22227 |
| cost USD, list price (mean) | 0.013 | 0.010 |
| wall seconds (mean) | 54.2 | 41.9 |
| timeouts | 0 | 0 |
| permission denials | 1 | 1 |

## By task

| task | category | baseline pass | facts pass | baseline cost | facts cost | SotuRail use |
|---|---|---:|---:|---:|---:|---|
| t13-structural-js-monorepo | structural | 3/3 | 3/3 | 0.011 | 0.009 |  |
| t16-structural-js-common-name | structural | 3/3 | 3/3 | 0.016 | 0.012 |  |

## Missed items (mean per run)

| task | baseline | facts |
|---|---:|---:|
| t13-structural-js-monorepo | 0.00 | 0.00 |
| t16-structural-js-common-name | 0.00 | 0.00 |

## Failed oracle checks

