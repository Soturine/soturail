export function normalizeCustomer(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("customer: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), priority: input.priority ?? 1 };
}
