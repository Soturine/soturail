import test from "node:test";
import assert from "node:assert/strict";
import { activateCoupon, createCoupon } from "../src/coupon.js";

test("coupon goes from draft to active", () => {
  const item = activateCoupon(createCoupon({ name: "First One" }));
  assert.equal(item.state, "active");
  assert.equal(item.key, "first-one");
});
