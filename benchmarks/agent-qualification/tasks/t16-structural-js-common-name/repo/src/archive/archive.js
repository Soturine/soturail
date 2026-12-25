export class ArchiveService {
  #source;

  constructor(source) {
    this.#source = source;
  }

  limit() {
    return this.#source.get("archive.limit") || 10;
  }
}
