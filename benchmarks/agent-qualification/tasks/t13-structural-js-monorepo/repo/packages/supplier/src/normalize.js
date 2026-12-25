export function normalizeSupplier(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("supplier: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), amount: input.amount ?? 0 };
}
