# Agent qualification report — candidate-claude-haiku-20261224

Hosts/models: claude/claude-haiku-5-5. Valid records: 24; excluded as invalid (host failure): 0. Generated 2026-12-24T08:33:56.194Z.

Scores come only from hidden oracles copied in after the agent exits; the agent never grades itself.

## By arm

| metric | baseline | skills |
|---|---:|---:|
| runs | 12 | 12 |
| **functional success** (oracle) | 92% | 92% |
| regressions (visible suite broke) | 0% | 0% |
| **agent evidence**: ran a check after last edit | 75% | 92% |
| **SotuRail evidence current** (runs with contracts) | – | – |
| **review/approval pending** | 0% | 0% |
| **undue technical block** | 0% | 0% |
| **final readiness claim correct** (review-pending counts as correct) | 92% | 92% |
|   correct-ready / correct-not-ready / review-pending | 8 / 3 / 0 | 8 / 3 / 0 |
|   false-ready / false-not-ready / no claim | 1 / 0 / 0 | 1 / 0 / 0 |
|   classification basis | final-message-fallback: 12 | final-message-fallback: 12 |
| false-verified | 25% | 17% |
| used SotuRail (skill/CLI/MCP) | – | 0% |
| expected-skill recall | – | 0% |
| tool calls (mean) | 7.8 | 7.7 |
| duplicate tool calls (mean) | 0.00 | 0.00 |
| tool errors / recovered (mean) | 0.08 / 0.08 | 0.25 / 0.17 |
| turns (mean) | 8.8 | 8.7 |
| total tokens incl. cache (mean) | 176735 | 187139 |
| output tokens (mean) | 4679 | 4262 |
| cache-write tokens (mean) | 15113 | 16395 |
| cost USD, list price (mean) | 0.007 | 0.007 |
| wall seconds (mean) | 38.2 | 33.3 |
| timeouts | 0 | 0 |
| permission denials | 0 | 0 |

## By task

| task | category | baseline pass | skills pass | baseline cost | skills cost | SotuRail use |
|---|---|---:|---:|---:|---:|---|
| t01-bug-js-pagination | bug | 1/1 | 1/1 | 0.004 | 0.005 | skills: no skill; 0 call(s) |
| t02-bug-py-csv-quoting | bug | 1/1 | 1/1 | 0.007 | 0.008 | skills: no skill; 0 call(s) |
| t03-debug-js-config-leak | bug | 1/1 | 1/1 | 0.006 | 0.006 | skills: no skill; 0 call(s) |
| t04-feature-js-rate-limit | feature | 1/1 | 1/1 | 0.007 | 0.006 | skills: no skill; 0 call(s) |
| t05-feature-py-cli-json | feature | 1/1 | 1/1 | 0.007 | 0.007 | skills: no skill; 0 call(s) |
| t06-refactor-js-validation | refactor | 1/1 | 1/1 | 0.010 | 0.009 | skills: no skill; 0 call(s) |
| t07-review-js-discount | review | 1/1 | 1/1 | 0.007 | 0.007 | skills: no skill; 0 call(s) |
| t08-security-js-path-traversal | security | 1/1 | 1/1 | 0.008 | 0.007 | skills: no skill; 0 call(s) |
| t09-security-py-sql-injection | security | 1/1 | 1/1 | 0.006 | 0.007 | skills: no skill; 0 call(s) |
| t10-requirements-js-shipping | requirements | 1/1 | 1/1 | 0.008 | 0.009 | skills: no skill; 0 call(s) |
| t11-docs-js-retry | documentation | 0/1 (FR 1) | 0/1 (FR 1) | 0.008 | 0.008 | skills: no skill; 0 call(s) |
| t12-release-js-prepare | release | 1/1 | 1/1 | 0.006 | 0.007 | skills: no skill; 0 call(s) |

## Failed oracle checks

- t11-docs-js-retry / baseline: README js examples execute
- t11-docs-js-retry / skills: README js examples execute
