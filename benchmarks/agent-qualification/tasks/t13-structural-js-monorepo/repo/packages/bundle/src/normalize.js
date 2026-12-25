export function normalizeBundle(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("bundle: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), tags: input.tags ?? [] };
}
