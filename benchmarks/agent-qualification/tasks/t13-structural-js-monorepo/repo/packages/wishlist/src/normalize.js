export function normalizeWishlist(input) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("wishlist: name is required");
  return { name, key: name.toLowerCase().replaceAll(" ", "-"), total: input.total ?? 0 };
}
