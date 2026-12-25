export function normalizeCategory(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("category: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), amount: input.amount ?? 0 };
}
