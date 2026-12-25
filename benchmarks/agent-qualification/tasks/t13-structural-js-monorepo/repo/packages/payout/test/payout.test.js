import test from "node:test";
import assert from "node:assert/strict";
import { activatePayout, createPayout } from "../src/payout.js";

test("payout goes from draft to active", () => {
  const item = activatePayout(createPayout({ name: "First One" }));
  assert.equal(item.state, "active");
  assert.equal(item.key, "first-one");
});
