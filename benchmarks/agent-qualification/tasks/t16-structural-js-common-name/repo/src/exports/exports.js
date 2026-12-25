export function rankExports(sellers, lookup) {
  return [...sellers].sort((a, b) => lookup.get(b) - lookup.get(a));
}
