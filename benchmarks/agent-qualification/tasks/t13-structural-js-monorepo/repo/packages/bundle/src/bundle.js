import { normalizeBundle } from "./normalize.js";

const STATES = ["draft", "active", "archived"];

export function createBundle(input) {
  const bundle = normalizeBundle(input);
  return { ...bundle, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateBundle(bundle) {
  if (bundle.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...bundle, state: STATES[1] };
}
