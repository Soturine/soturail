import { normalizeCategory } from "./normalize.js";

const STATES = ["draft", "active", "blocked"];

export function createCategory(input) {
  const category = normalizeCategory(input);
  return { ...category, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateCategory(category) {
  if (category.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...category, state: STATES[1] };
}
