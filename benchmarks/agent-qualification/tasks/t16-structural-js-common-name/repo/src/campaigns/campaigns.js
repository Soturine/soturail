export class CampaignsService {
  #source;

  constructor(source) {
    this.#source = source;
  }

  limit() {
    return this.#source.get("campaigns.limit") || 10;
  }
}
