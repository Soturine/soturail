import { normalizeWebhook } from "./normalize.js";

const STATES = ["draft", "active", "paused"];

export function createWebhook(input) {
  const webhook = normalizeWebhook(input);
  return { ...webhook, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateWebhook(webhook) {
  if (webhook.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...webhook, state: STATES[1] };
}
