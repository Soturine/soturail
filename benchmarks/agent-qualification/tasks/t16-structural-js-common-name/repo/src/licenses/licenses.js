export class LicensesService {
  #source;

  constructor(source) {
    this.#source = source;
  }

  limit() {
    return this.#source.get("licenses.limit") || 10;
  }
}
