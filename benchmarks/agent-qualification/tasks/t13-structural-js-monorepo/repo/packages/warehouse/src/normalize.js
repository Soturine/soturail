export function normalizeWarehouse(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("warehouse: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), total: input.total ?? 0 };
}
