import { normalizeCoupon } from "./normalize.js";

const STATES = ["draft", "active", "archived"];

export function createCoupon(input) {
  const coupon = normalizeCoupon(input);
  return { ...coupon, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateCoupon(coupon) {
  if (coupon.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...coupon, state: STATES[1] };
}
