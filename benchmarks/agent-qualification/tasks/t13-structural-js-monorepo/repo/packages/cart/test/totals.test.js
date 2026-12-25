import test from "node:test";
import assert from "node:assert/strict";
import { subtotal } from "../src/totals.js";

test("subtotal adds all lines", () => {
  assert.equal(subtotal({ lines: [{ sku: "a", qty: 2, unitPrice: 5 }, { sku: "b", qty: 1, unitPrice: 7 }] }), 17);
});
