export function lineTotal(line) {
  return { net: line.count * line.cents, tax: 0 };
}
