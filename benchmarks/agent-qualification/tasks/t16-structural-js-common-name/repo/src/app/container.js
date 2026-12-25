import { PriceBook } from "../catalog/price-book.js";
import { RateBook } from "../rates/rate-book.js";
import { StockLevels } from "../stock/stock-levels.js";
import { Settings } from "../settings/settings.js";
import { ScoreBoard } from "../scores/score-board.js";
import { FeeTable } from "../fees/fee-table.js";
import { createBasket } from "../basket/basket.js";
import { QuoteService } from "../quote/quote.js";
import { createBadges } from "../badge/badge.js";
import { createInsurance } from "../insurance/insurance.js";
import { BundleBuilder } from "../bundles/bundles.js";
import { createCommission } from "../commission/commission.js";
import { ArchiveService } from "../archive/archive.js";
import { CampaignsService } from "../campaigns/campaigns.js";

export function createContainer(data) {
  const book = new PriceBook(data.prices);
  const levels = new StockLevels(data.stock);
  const settings = new Settings(data.settings);
  const scores = new ScoreBoard(data.scores);
  const rates = new RateBook(data.rates);
  const fees = new FeeTable(data.fees);
  return {
    lookups: { articles: book, source: book, levels, scores, rates, table: fees },
    basket: createBasket({ prices: book }),
    quotes: new QuoteService(book),
    badge: createBadges({ catalog: book, levels }),
    insurance: createInsurance(book),
    bundles: new BundleBuilder({ tariff: book, rates }),
    commission: createCommission(book, settings.get("commission.percent")),
    archive: new ArchiveService(settings),
    campaigns: new CampaignsService(settings)
  };
}
