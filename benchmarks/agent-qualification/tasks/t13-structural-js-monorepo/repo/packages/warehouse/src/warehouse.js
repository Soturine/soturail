import { normalizeWarehouse } from "./normalize.js";

const STATES = ["draft", "active", "paused"];

export function createWarehouse(input) {
  const warehouse = normalizeWarehouse(input);
  return { ...warehouse, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateWarehouse(warehouse) {
  if (warehouse.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...warehouse, state: STATES[1] };
}
