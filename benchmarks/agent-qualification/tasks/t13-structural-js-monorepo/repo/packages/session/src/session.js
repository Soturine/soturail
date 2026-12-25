import { normalizeSession } from "./normalize.js";

const STATES = ["draft", "active", "blocked"];

export function createSession(input) {
  const session = normalizeSession(input);
  return { ...session, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateSession(session) {
  if (session.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...session, state: STATES[1] };
}
