export class CouriersService {
  #source;

  constructor(source) {
    this.#source = source;
  }

  limit() {
    return this.#source.get("couriers.limit") || 10;
  }
}
