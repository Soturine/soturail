/** Current price of every article, in cents. */
export class PriceBook {
  #entries;

  constructor(entries) {
    this.#entries = new Map(entries.map((entry) => [entry.sku, entry]));
  }

  get(sku) {
    return this.#entries.get(sku)?.price ?? 0;
  }

  has(sku) {
    return this.#entries.has(sku);
  }
}
