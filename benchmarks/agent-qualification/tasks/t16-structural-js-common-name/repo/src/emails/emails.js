export class EmailsService {
  #source;

  constructor(source) {
    this.#source = source;
  }

  limit() {
    return this.#source.get("emails.limit") || 10;
  }
}
