export function byPrice(items, lookup) {
  return [...items].sort((left, right) => lookup.get(left).amount - lookup.get(right).amount);
}
