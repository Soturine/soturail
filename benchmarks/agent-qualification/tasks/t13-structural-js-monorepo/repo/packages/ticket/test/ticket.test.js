import test from "node:test";
import assert from "node:assert/strict";
import { activateTicket, createTicket } from "../src/ticket.js";

test("ticket goes from draft to active", () => {
  const item = activateTicket(createTicket({ name: "First One" }));
  assert.equal(item.state, "active");
  assert.equal(item.key, "first-one");
});
