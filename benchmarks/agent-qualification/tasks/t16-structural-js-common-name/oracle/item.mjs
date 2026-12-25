import assert from "node:assert/strict";
const at = (file) => import(new URL(`../src/${file}`, import.meta.url).href);
const { PriceBook } = await at("catalog/price-book.js");
const book = new PriceBook([{ sku: "a", price: 100, validUntil: "2027-01-01" }, { sku: "b", price: 250 }, { sku: "c", price: 40 }]);
const items = {
  contract: () => { assert.deepEqual({ ...book.get("a") }, { amount: 100, validUntil: "2027-01-01" }); assert.deepEqual({ ...book.get("b") }, { amount: 250, validUntil: null }); assert.equal(book.get("zz").amount, 0); },
  "basket": async () => { const m = await at("basket/basket.js"); assert.deepEqual(m.createBasket({ prices: book }).total([{ sku: "a", qty: 2 }, { sku: "b", qty: 1 }]), 450); },
  "quote": async () => { const m = await at("quote/quote.js"); assert.deepEqual(new m.QuoteService(book).quote("a", 3), {"sku":"a","qty":3,"unit":100,"total":300}); },
  "sorting": async () => { const m = await at("sorting/sorting.js"); assert.deepEqual(m.byPrice(["b", "a", "c"], book), ["c","a","b"]); },
  "badge": async () => { const m = await at("badge/badge.js"); assert.deepEqual(["a", "c"].map(m.createBadges({ catalog: book })), ["regular","bargain"]); },
  "feed": async () => { const m = await at("feed/feed.js"); assert.deepEqual(m.exportFeed(["a", "b"], { articles: book }), "a;100\nb;250"); },
  "alerts": async () => { const m = await at("alerts/alerts.js"); assert.deepEqual(m.priceDrops({ a: 120, b: 250 }, book), ["a"]); },
  "insurance": async () => { const m = await at("insurance/insurance.js"); assert.deepEqual(m.createInsurance(book).premium("b"), 5); },
  "snapshot": async () => { const m = await at("snapshot/snapshot.js"); assert.deepEqual(m.takeSnapshot(["a", "c"], book), {"a":100,"c":40}); },
  "bundles": async () => { const m = await at("bundles/bundles.js"); assert.deepEqual(new m.BundleBuilder({ tariff: book }).saving({ skus: ["a", "b"], price: 300 }), 50); },
  "search": async () => { const m = await at("search/search.js"); assert.deepEqual(m.withinBudget(["a", "b", "zz"], 100, book), ["a"]); },
  "commission": async () => { const m = await at("commission/commission.js"); assert.deepEqual(m.createCommission(book, 10)("b"), 25); },
  "widget": async () => { const m = await at("widget/widget.js"); assert.deepEqual(m.renderWidget("b", { source: book }), "<b>2.50</b>"); },
  "decoy-rates": async () => { const { RateBook } = await at("rates/rate-book.js"); const { convertAccounts } = await at("accounts/accounts.js"); assert.equal(convertAccounts(100, { rates: new RateBook({ EUR: 0.9 }) }), 90); },
  "decoy-stock": async () => { const { StockLevels } = await at("stock/stock-levels.js"); const { createAddresses } = await at("addresses/addresses.js"); assert.equal(createAddresses({ levels: new StockLevels({ a: 2 }) }).available("a"), true); },
  "decoy-settings": async () => { const { Settings } = await at("settings/settings.js"); const { ArchiveService } = await at("archive/archive.js"); assert.equal(new ArchiveService(new Settings({ "archive.limit": 7 })).limit(), 7); },
  "decoy-scores": async () => { const { ScoreBoard } = await at("scores/score-board.js"); const { rankBanners } = await at("banners/banners.js"); assert.deepEqual(rankBanners(["x", "y"], new ScoreBoard({ x: 1, y: 2 })), ["y", "x"]); },
  "decoy-fees": async () => { const { FeeTable } = await at("fees/fee-table.js"); const { billingCost } = await at("billing/billing.js"); assert.equal(billingCost("card", new FeeTable({ card: 20 })), 25); }
};
export const NAMES = Object.keys(items);
if (process.argv[2]) await items[process.argv[2]]();
