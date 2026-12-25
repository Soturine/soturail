export class QuoteService {
  #source;

  constructor(source) {
    this.#source = source;
  }

  quote(sku, qty) {
    const unit = this.#source.get(sku);
    return { sku, qty, unit, total: unit * qty };
  }
}
