import { normalizeSubscription } from "./normalize.js";

const STATES = ["draft", "active", "paused"];

export function createSubscription(input) {
  const subscription = normalizeSubscription(input);
  return { ...subscription, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateSubscription(subscription) {
  if (subscription.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...subscription, state: STATES[1] };
}
