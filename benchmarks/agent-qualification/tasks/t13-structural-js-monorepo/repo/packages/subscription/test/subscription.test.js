import test from "node:test";
import assert from "node:assert/strict";
import { activateSubscription, createSubscription } from "../src/subscription.js";

test("subscription goes from draft to active", () => {
  const item = activateSubscription(createSubscription({ name: "First One" }));
  assert.equal(item.state, "active");
  assert.equal(item.key, "first-one");
});
