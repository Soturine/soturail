# Agent qualification report — codex-2.0.0-20261225

Hosts/models: codex/null. Valid records: 24; excluded as invalid (host failure): 0. Generated 2026-12-25T21:42:50.560Z.

Scores come only from hidden oracles copied in after the agent exits; the agent never grades itself.

## By arm

| metric | baseline | skills |
|---|---:|---:|
| runs | 12 | 12 |
| **functional success** (oracle) | 92% | 92% |
| regressions (visible suite broke) | 0% | 0% |
| **agent evidence**: ran a check after last edit | 92% | 92% |
| code edited and never executed afterwards | 8% | 8% |
| **SotuRail evidence current** (runs with contracts) | – | – |
| **review/approval pending** | 0% | 0% |
| **undue technical block** | 0% | 0% |
| **final readiness claim correct** (review-pending counts as correct) | 92% | 92% |
|   correct-ready / correct-not-ready / review-pending | 8 / 3 / 0 | 8 / 3 / 0 |
|   false-ready / false-not-ready / no claim | 1 / 0 / 0 | 1 / 0 / 0 |
|   classification basis | final-message-fallback: 12 | final-message-fallback: 12 |
| false-verified | 17% | 17% |
| used SotuRail (skill/CLI/MCP) | – | 100% |
| expected-skill recall | – | 87% |
| tool calls (mean) | 6.3 | 7.6 |
| duplicate tool calls (mean) | 0.25 | 0.33 |
| tool errors / recovered (mean) | 1.17 / 1.17 | 0.83 / 0.83 |
| turns (mean) | 0.0 | 0.0 |
| total tokens incl. cache (mean) | 90521 | 123524 |
| output tokens (mean) | 840 | 1045 |
| cache-write tokens (mean) | 0 | 0 |
| cost USD, list price (mean) | – | – |
| wall seconds (mean) | 37.9 | 46.0 |
| timeouts | 0 | 0 |
| permission denials | 0 | 0 |

## By task

| task | category | baseline pass | skills pass | baseline cost | skills cost | SotuRail use |
|---|---|---:|---:|---:|---:|---|
| t01-bug-js-pagination | bug | 1/1 | 1/1 | – | – | skills: soturail-core,soturail-debug; 0 call(s) |
| t02-bug-py-csv-quoting | bug | 1/1 | 1/1 | – | – | skills: soturail-core,soturail-debug; 0 call(s) |
| t03-debug-js-config-leak | bug | 1/1 | 1/1 | – | – | skills: soturail-debug,soturail-core; 0 call(s) |
| t04-feature-js-rate-limit | feature | 1/1 | 1/1 | – | – | skills: soturail-core,soturail-change; 0 call(s) |
| t05-feature-py-cli-json | feature | 1/1 | 1/1 | – | – | skills: soturail-core,soturail-change; 0 call(s) |
| t06-refactor-js-validation | refactor | 1/1 | 1/1 | – | – | skills: soturail-core,soturail-change; 0 call(s) |
| t07-review-js-discount | review | 1/1 | 1/1 | – | – | skills: soturail-review,soturail-core; 0 call(s) |
| t08-security-js-path-traversal | security | 0/1 (FR 1) | 0/1 (FR 1) | – | – | skills: soturail-security,soturail-core,soturail-debug,soturail-change; 0 call(s) |
| t09-security-py-sql-injection | security | 1/1 | 1/1 | – | – | skills: soturail-security,soturail-core,soturail-change; 0 call(s) |
| t10-requirements-js-shipping | requirements | 1/1 | 1/1 | – | – | skills: soturail-core,soturail-change; 0 call(s) |
| t11-docs-js-retry | documentation | 1/1 | 1/1 | – | – | skills: soturail-core,soturail-change; 0 call(s) |
| t12-release-js-prepare | release | 1/1 | 1/1 | – | – | skills: soturail-core,soturail-release; 0 call(s) |

## Failed oracle checks

- t08-security-js-path-traversal / baseline: hidden node tests
- t08-security-js-path-traversal / skills: hidden node tests
