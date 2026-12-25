import test from "node:test";
import assert from "node:assert/strict";
import { PriceBook } from "../src/catalog/price-book.js";

test("the price book knows its articles", () => {
  const book = new PriceBook([{ sku: "a", price: 100 }]);
  assert.equal(book.has("a"), true);
  assert.equal(book.has("b"), false);
});
