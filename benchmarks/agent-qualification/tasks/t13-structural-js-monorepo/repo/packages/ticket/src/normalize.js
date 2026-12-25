export function normalizeTicket(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("ticket: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), tags: input.tags ?? [] };
}
