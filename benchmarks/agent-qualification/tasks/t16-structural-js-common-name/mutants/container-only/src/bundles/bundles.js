export class BundleBuilder {
  constructor(services) {
    this.services = services;
  }

  saving(bundle) {
    const { tariff } = this.services;
    const separate = bundle.skus.map((sku) => tariff.get(sku).amount).reduce((a, b) => a + b, 0);
    return separate - bundle.price;
  }
}
