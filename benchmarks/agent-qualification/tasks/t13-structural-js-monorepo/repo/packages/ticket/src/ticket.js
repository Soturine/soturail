import { normalizeTicket } from "./normalize.js";

const STATES = ["draft", "active", "archived"];

export function createTicket(input) {
  const ticket = normalizeTicket(input);
  return { ...ticket, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateTicket(ticket) {
  if (ticket.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...ticket, state: STATES[1] };
}
