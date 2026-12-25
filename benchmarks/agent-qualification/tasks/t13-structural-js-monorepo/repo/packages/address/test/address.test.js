import test from "node:test";
import assert from "node:assert/strict";
import { activateAddress, createAddress } from "../src/address.js";

test("address goes from draft to active", () => {
  const item = activateAddress(createAddress({ name: "First One" }));
  assert.equal(item.state, "active");
  assert.equal(item.key, "first-one");
});
