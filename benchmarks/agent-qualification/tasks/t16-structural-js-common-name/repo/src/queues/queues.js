export class QueuesService {
  #source;

  constructor(source) {
    this.#source = source;
  }

  limit() {
    return this.#source.get("queues.limit") || 10;
  }
}
