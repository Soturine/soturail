import { normalizePayout } from "./normalize.js";

const STATES = ["draft", "active", "archived"];

export function createPayout(input) {
  const payout = normalizePayout(input);
  return { ...payout, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activatePayout(payout) {
  if (payout.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...payout, state: STATES[1] };
}
