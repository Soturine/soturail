import { normalizeSupplier } from "./normalize.js";

const STATES = ["draft", "active", "blocked"];

export function createSupplier(input) {
  const supplier = normalizeSupplier(input);
  return { ...supplier, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateSupplier(supplier) {
  if (supplier.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...supplier, state: STATES[1] };
}
