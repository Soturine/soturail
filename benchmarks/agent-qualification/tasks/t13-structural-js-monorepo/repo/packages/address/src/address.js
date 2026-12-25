import { normalizeAddress } from "./normalize.js";

const STATES = ["draft", "active", "paused"];

export function createAddress(input) {
  const address = normalizeAddress(input);
  return { ...address, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateAddress(address) {
  if (address.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...address, state: STATES[1] };
}
