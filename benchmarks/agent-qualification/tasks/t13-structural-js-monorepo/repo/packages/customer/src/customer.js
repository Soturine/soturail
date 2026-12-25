import { normalizeCustomer } from "./normalize.js";

const STATES = ["draft", "active", "expired"];

export function createCustomer(input) {
  const customer = normalizeCustomer(input);
  return { ...customer, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateCustomer(customer) {
  if (customer.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...customer, state: STATES[1] };
}
