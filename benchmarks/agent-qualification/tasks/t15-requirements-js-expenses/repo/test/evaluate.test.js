import test from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "../src/evaluate.js";

test("evaluate exists", () => {
  assert.equal(typeof evaluate, "function");
});
