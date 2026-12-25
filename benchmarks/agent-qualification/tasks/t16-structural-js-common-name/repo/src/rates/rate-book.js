/** Exchange rate of every currency. */
export class RateBook {
  #items;

  constructor(items) {
    this.#items = new Map(Object.entries(items));
  }

  get(key) {
    return this.#items.get(key) ?? 1;
  }

  has(key) {
    return this.#items.has(key);
  }
}
