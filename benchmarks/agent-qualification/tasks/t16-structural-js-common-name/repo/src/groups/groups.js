export class GroupsService {
  #source;

  constructor(source) {
    this.#source = source;
  }

  limit() {
    return this.#source.get("groups.limit") || 10;
  }
}
