/** Point-of-sale terminals send cents and expect cents back. Not related to packages/pricing. */
export function lineTotal(line) {
  return line.count * line.cents;
}
