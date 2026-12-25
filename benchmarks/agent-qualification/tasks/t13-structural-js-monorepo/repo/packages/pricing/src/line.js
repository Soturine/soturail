/** Amount of one cart line, after the line discount. */
export function lineTotal(line) {
  return line.qty * line.unitPrice * (1 - (line.discount ?? 0));
}

/** Weight of one cart line in grams. */
export function lineWeight(line) {
  return line.qty * (line.grams ?? 0);
}
