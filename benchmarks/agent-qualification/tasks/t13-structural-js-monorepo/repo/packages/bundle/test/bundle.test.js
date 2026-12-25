import test from "node:test";
import assert from "node:assert/strict";
import { activateBundle, createBundle } from "../src/bundle.js";

test("bundle goes from draft to active", () => {
  const item = activateBundle(createBundle({ name: "First One" }));
  assert.equal(item.state, "active");
  assert.equal(item.key, "first-one");
});
