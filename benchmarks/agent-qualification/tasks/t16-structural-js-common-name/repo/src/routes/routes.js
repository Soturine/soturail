export class RoutesService {
  #source;

  constructor(source) {
    this.#source = source;
  }

  limit() {
    return this.#source.get("routes.limit") || 10;
  }
}
