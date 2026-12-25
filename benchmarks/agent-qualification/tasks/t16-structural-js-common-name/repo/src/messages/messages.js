export class MessagesService {
  #source;

  constructor(source) {
    this.#source = source;
  }

  limit() {
    return this.#source.get("messages.limit") || 10;
  }
}
