import test from "node:test";
import assert from "node:assert/strict";
import { lineTotal, lineWeight } from "../src/line.js";

test("lineTotal applies the line discount and the tax rate", () => {
  assert.deepEqual(lineTotal({ qty: 2, unitPrice: 10 }), { net: 20, tax: 0 });
  assert.deepEqual(lineTotal({ qty: 2, unitPrice: 10, discount: 0.25, taxRate: 0.2 }), { net: 15, tax: 3 });
});

test("lineWeight", () => {
  assert.equal(lineWeight({ qty: 3, grams: 200 }), 600);
});
