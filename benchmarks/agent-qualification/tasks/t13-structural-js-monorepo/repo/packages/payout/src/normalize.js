export function normalizePayout(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("payout: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), tags: input.tags ?? [] };
}
