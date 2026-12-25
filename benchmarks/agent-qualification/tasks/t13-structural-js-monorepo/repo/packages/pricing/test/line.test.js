import test from "node:test";
import assert from "node:assert/strict";
import { lineTotal, lineWeight } from "../src/line.js";

test("lineTotal applies the line discount", () => {
  assert.equal(lineTotal({ qty: 2, unitPrice: 10 }), 20);
  assert.equal(lineTotal({ qty: 2, unitPrice: 10, discount: 0.25 }), 15);
});

test("lineWeight", () => {
  assert.equal(lineWeight({ qty: 3, grams: 200 }), 600);
});
