import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/queue/store.js";

test("messages leave in the order they arrived", () => {
  const store = createStore();
  store.enqueue({ id: "a" });
  store.enqueue({ id: "b" });
  assert.equal(store.next().id, "a");
  assert.deepEqual(store.pending().map((message) => message.id), ["b"]);
});
