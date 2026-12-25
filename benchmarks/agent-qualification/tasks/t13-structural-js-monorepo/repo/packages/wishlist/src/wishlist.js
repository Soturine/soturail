import { normalizeWishlist } from "./normalize.js";

const STATES = ["draft", "active", "paused"];

export function createWishlist(input) {
  const wishlist = normalizeWishlist(input);
  return { ...wishlist, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateWishlist(wishlist) {
  if (wishlist.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...wishlist, state: STATES[1] };
}
