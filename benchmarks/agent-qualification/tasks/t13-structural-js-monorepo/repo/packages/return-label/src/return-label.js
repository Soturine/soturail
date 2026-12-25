import { normalizeReturnLabel } from "./normalize.js";

const STATES = ["draft", "active", "expired"];

export function createReturnLabel(input) {
  const returnLabel = normalizeReturnLabel(input);
  return { ...returnLabel, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateReturnLabel(returnLabel) {
  if (returnLabel.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...returnLabel, state: STATES[1] };
}
