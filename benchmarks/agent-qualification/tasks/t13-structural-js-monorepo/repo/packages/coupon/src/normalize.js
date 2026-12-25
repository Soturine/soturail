export function normalizeCoupon(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("coupon: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), tags: input.tags ?? [] };
}
