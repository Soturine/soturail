export function rankReferrals(sellers, lookup) {
  return [...sellers].sort((a, b) => lookup.get(b) - lookup.get(a));
}
