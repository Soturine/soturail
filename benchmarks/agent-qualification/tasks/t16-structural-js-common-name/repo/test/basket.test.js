import test from "node:test";
import assert from "node:assert/strict";
import { createContainer } from "../src/app/container.js";

test("a basket adds quantity times price", () => {
  const { basket } = createContainer({ prices: [{ sku: "a", price: 100 }], stock: {}, settings: {}, scores: {}, rates: {}, fees: {} });
  assert.equal(basket.total([{ sku: "a", qty: 2 }]), 200);
});
