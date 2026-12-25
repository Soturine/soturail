export function normalizeSubscription(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("subscription: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), total: input.total ?? 0 };
}
