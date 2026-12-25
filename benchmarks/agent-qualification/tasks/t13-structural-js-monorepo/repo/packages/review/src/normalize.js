export function normalizeReview(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("review: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), amount: input.amount ?? 0 };
}
