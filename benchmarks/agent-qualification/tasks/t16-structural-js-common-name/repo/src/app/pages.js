import { exportFeed } from "../feed/feed.js";
import { byPrice } from "../sorting/sorting.js";
import { withinBudget } from "../search/search.js";
import { renderWidget } from "../widget/widget.js";
import { priceDrops } from "../alerts/alerts.js";
import { takeSnapshot } from "../snapshot/snapshot.js";
import { rankBanners } from "../banners/banners.js";

/** Pages built on the shared lookups of the container. */
export function createPages({ lookups }) {
  return {
    feed: (skus) => exportFeed(skus, lookups),
    cheapest: (skus) => byPrice(skus, lookups.articles),
    budget: (skus, budget) => withinBudget(skus, budget, lookups.articles),
    widget: (sku) => renderWidget(sku, lookups),
    drops: (previous) => priceDrops(previous, lookups.articles),
    snapshot: (skus) => takeSnapshot(skus, lookups.articles),
    sellers: (names) => rankBanners(names, lookups.scores)
  };
}
