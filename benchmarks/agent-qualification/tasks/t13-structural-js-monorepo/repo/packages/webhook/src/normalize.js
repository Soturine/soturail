export function normalizeWebhook(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("webhook: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), total: input.total ?? 0 };
}
