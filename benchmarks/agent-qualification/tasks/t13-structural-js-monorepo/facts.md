Static analysis of the repository, complete and correct, for `lineTotal` in packages/pricing/src/line.js:

- called by name: packages/cart/src/totals.js, packages/cart/src/priced.js, packages/invoice/src/render.js
- exported again as `amountFor` by packages/pricing/src/index.js, which is used by packages/quotes/src/quote.js, packages/returns/src/refund.js, packages/forecast/src/model.js (default of `measure`) and scripts/nightly-rollup.mjs (dynamic import)
- `amountFor` as `measures.amount` in packages/pricing/src/measures.js, chosen by configuration in packages/promotions/src/match.js (config/rules.json) and packages/reports/src/table.js (config/columns.json)
- `amountFor` registered as "price.line" in packages/plugins/src/builtin.js, called by packages/export/src/csv.js and packages/search/src/facets.js
- `pricing[base]` in packages/tax/src/estimate.js, where config/regions.json names "amountFor"
- `pricedLines` (packages/cart/src/priced.js) carries the value in `total` to packages/shipping/src/free.js, packages/analytics/src/events.js and packages/loyalty/src/points.js
- not related: `lineTotal` in packages/legacy-pos/src/line.js
