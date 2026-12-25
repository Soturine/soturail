export function normalizeLocale(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("locale: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), tags: input.tags ?? [] };
}
