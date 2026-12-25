export function sumBy(items, pick) {
  let total = 0;
  for (const item of items) total += pick(item);
  return total;
}
