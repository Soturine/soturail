export function normalizeSession(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("session: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), amount: input.amount ?? 0 };
}
