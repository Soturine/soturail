import test from "node:test";
import assert from "node:assert/strict";
import { rewardsFor } from "../src/match.js";

test("twelve units earn a sticker", () => {
  assert.deepEqual(rewardsFor({ sku: "a", qty: 12, unitPrice: 1 }), ["sticker"]);
});
