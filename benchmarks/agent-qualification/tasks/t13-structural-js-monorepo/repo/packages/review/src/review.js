import { normalizeReview } from "./normalize.js";

const STATES = ["draft", "active", "blocked"];

export function createReview(input) {
  const review = normalizeReview(input);
  return { ...review, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateReview(review) {
  if (review.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...review, state: STATES[1] };
}
