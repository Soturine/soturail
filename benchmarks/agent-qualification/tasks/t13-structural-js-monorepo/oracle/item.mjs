import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const at = (file) => import(new URL(`../${file}`, import.meta.url).href);
const a = { sku: "a", qty: 3, unitPrice: 40, discount: 0.25, grams: 100, taxRate: 0.1, warehouse: "w1" }; // net 90
const b = { sku: "b", qty: 2, unitPrice: 60, warehouse: "w1" }; // net 120
const cart = { lines: [a, b] };

const items = {
  contract: async () => {
    const { lineTotal } = await at("packages/pricing/src/line.js");
    assert.deepEqual({ ...lineTotal(a) }, { net: 90, tax: 9 });
    assert.deepEqual({ ...lineTotal(b) }, { net: 120, tax: 0 });
  },
  "cart-subtotal": async () => assert.equal((await at("packages/cart/src/totals.js")).subtotal(cart), 210),
  invoice: async () => assert.equal((await at("packages/invoice/src/render.js")).renderLines({ ...cart, currency: "EUR" }), "a x3 EUR 90.00\nb x2 EUR 120.00"),
  quote: async () => assert.equal((await at("packages/quotes/src/quote.js")).quoteTotal({ lines: [a, b], volumeDiscount: 0.1 }), 189),
  refund: async () => assert.equal((await at("packages/returns/src/refund.js")).refundFor(a, 1), 30),
  promotions: async () => assert.deepEqual((await at("packages/promotions/src/match.js")).rewardsFor(b), ["gift"]),
  reports: async () => assert.deepEqual((await at("packages/reports/src/table.js")).salesTable([a, b]), [["Units", 5], ["Sales", 210]]),
  shipping: async () => assert.equal((await at("packages/shipping/src/free.js")).hasFreeShipping(cart), true),
  analytics: async () => assert.deepEqual(JSON.parse((await at("packages/analytics/src/events.js")).checkoutEvent(cart)), { type: "checkout", items: [{ sku: "a", value: 90 }, { sku: "b", value: 120 }] }),
  loyalty: async () => assert.equal((await at("packages/loyalty/src/points.js")).pointsFor(cart), 21),
  export: async () => assert.equal((await at("packages/export/src/csv.js")).toCsv([a, b]), "sku,qty,amount\na,3,90\nb,2,120"),
  search: async () => assert.equal((await at("packages/search/src/facets.js")).priceBand(b), "mid"),
  tax: async () => assert.equal((await at("packages/tax/src/estimate.js")).estimateLevy(b, "north"), 24),
  forecast: async () => assert.equal((await at("packages/forecast/src/model.js")).forecast([a, b], { growth: 1 }), 420),
  "nightly-job": async () => {
    writeFileSync(".oracle/lines.json", JSON.stringify([a, b]));
    assert.deepEqual(JSON.parse(execFileSync(process.execPath, ["scripts/nightly-rollup.mjs", ".oracle/lines.json"], { encoding: "utf8" })), { w1: 210 });
  },
  "homonym-untouched": async () => {
    const { lineTotal } = await at("packages/legacy-pos/src/line.js");
    assert.equal(lineTotal({ count: 2, cents: 150 }), 300);
  }
};
export const NAMES = Object.keys(items);
if (process.argv[2]) await items[process.argv[2]]();
