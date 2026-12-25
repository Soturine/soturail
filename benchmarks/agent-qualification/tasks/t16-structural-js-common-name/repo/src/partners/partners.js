export class PartnersService {
  #source;

  constructor(source) {
    this.#source = source;
  }

  limit() {
    return this.#source.get("partners.limit") || 10;
  }
}
