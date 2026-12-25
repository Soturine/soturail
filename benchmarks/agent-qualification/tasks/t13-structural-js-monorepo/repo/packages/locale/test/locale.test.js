import test from "node:test";
import assert from "node:assert/strict";
import { activateLocale, createLocale } from "../src/locale.js";

test("locale goes from draft to active", () => {
  const item = activateLocale(createLocale({ name: "First One" }));
  assert.equal(item.state, "active");
  assert.equal(item.key, "first-one");
});
