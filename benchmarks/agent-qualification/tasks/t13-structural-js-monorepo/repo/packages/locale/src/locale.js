import { normalizeLocale } from "./normalize.js";

const STATES = ["draft", "active", "archived"];

export function createLocale(input) {
  const locale = normalizeLocale(input);
  return { ...locale, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateLocale(locale) {
  if (locale.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...locale, state: STATES[1] };
}
