Static analysis of the repository, complete and correct, for calls of `PriceBook#get` (other classes also have a `get`; those calls are not in this list):

- src/basket/basket.js: `return { total: (lines) => lines.reduce((sum, line) => sum + line.qty * prices.get(line.sku), 0) };`
- src/quote/quote.js: `const unit = this.#source.get(sku);`
- src/sorting/sorting.js: `return [...items].sort((left, right) => lookup.get(left) - lookup.get(right));`
- src/badge/badge.js: `return (sku) => (ctx.catalog.get(sku) < 100 ? "bargain" : "regular");`
- src/feed/feed.js: `return skus.map((sku) => `${sku};${articles.get(sku)}`).join("\n");`
- src/alerts/alerts.js: `return Object.keys(previous).filter((sku) => current.get(sku) < previous[sku]);`
- src/insurance/insurance.js: `return { premium: (sku) => premiumFor(sku, { get: (key) => reader.get(key) }) };`
- src/snapshot/snapshot.js: `return Object.fromEntries(skus.map((sku) => [sku, store.get(sku)]));`
- src/bundles/bundles.js: `const separate = bundle.skus.map((sku) => tariff.get(sku)).reduce((a, b) => a + b, 0);`
- src/search/search.js: `return skus.filter((sku) => index.has(sku) && index.get(sku) <= budget);`
- src/commission/commission.js: `export const createCommission = (table, percent) => (sku) => Math.floor((table.get(sku) * percent) / 100);`
- src/widget/widget.js: `const price = view.source.get(sku);`
