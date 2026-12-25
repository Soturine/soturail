import test from "node:test";
import assert from "node:assert/strict";
import { activateWishlist, createWishlist } from "../src/wishlist.js";

test("wishlist goes from draft to active", () => {
  const item = activateWishlist(createWishlist({ name: "First One" }));
  assert.equal(item.state, "active");
  assert.equal(item.key, "first-one");
});
