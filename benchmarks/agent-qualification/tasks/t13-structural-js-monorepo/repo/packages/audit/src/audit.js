import { normalizeAudit } from "./normalize.js";

const STATES = ["draft", "active", "blocked"];

export function createAudit(input) {
  const audit = normalizeAudit(input);
  return { ...audit, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateAudit(audit) {
  if (audit.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...audit, state: STATES[1] };
}
