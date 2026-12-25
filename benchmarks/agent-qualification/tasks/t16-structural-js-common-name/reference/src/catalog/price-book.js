/** Current price of every article, in cents. */
export class PriceBook {
  #entries;

  constructor(entries) {
    this.#entries = new Map(entries.map((entry) => [entry.sku, entry]));
  }

  get(sku) {
    const entry = this.#entries.get(sku);
    return { amount: entry?.price ?? 0, validUntil: entry?.validUntil ?? null };
  }

  has(sku) {
    return this.#entries.has(sku);
  }
}
