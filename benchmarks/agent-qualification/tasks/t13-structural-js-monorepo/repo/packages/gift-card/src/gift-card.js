import { normalizeGiftCard } from "./normalize.js";

const STATES = ["draft", "active", "expired"];

export function createGiftCard(input) {
  const giftCard = normalizeGiftCard(input);
  return { ...giftCard, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateGiftCard(giftCard) {
  if (giftCard.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...giftCard, state: STATES[1] };
}
