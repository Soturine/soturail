export function normalizeAddress(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("address: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), total: input.total ?? 0 };
}
