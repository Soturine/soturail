import test from "node:test";
import assert from "node:assert/strict";
import { activateWebhook, createWebhook } from "../src/webhook.js";

test("webhook goes from draft to active", () => {
  const item = activateWebhook(createWebhook({ name: "First One" }));
  assert.equal(item.state, "active");
  assert.equal(item.key, "first-one");
});
