/** Fee of every payment method, in cents. */
export class FeeTable {
  #items;

  constructor(items) {
    this.#items = new Map(Object.entries(items));
  }

  get(key) {
    return this.#items.get(key) ?? 0;
  }

  has(key) {
    return this.#items.has(key);
  }
}
