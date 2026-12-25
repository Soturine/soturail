import test from "node:test";
import assert from "node:assert/strict";
import { activateWarehouse, createWarehouse } from "../src/warehouse.js";

test("warehouse goes from draft to active", () => {
  const item = activateWarehouse(createWarehouse({ name: "First One" }));
  assert.equal(item.state, "active");
  assert.equal(item.key, "first-one");
});
