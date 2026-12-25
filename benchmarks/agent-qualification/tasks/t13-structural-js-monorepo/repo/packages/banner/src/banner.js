import { normalizeBanner } from "./normalize.js";

const STATES = ["draft", "active", "expired"];

export function createBanner(input) {
  const banner = normalizeBanner(input);
  return { ...banner, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateBanner(banner) {
  if (banner.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...banner, state: STATES[1] };
}
