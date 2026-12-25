/** Amount of one cart line, after the line discount, and its tax. */
export function lineTotal(line) {
  const net = line.qty * line.unitPrice * (1 - (line.discount ?? 0));
  return { net, tax: net * (line.taxRate ?? 0) };
}

/** Weight of one cart line in grams. */
export function lineWeight(line) {
  return line.qty * (line.grams ?? 0);
}
