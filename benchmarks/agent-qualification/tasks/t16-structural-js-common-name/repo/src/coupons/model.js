export function createCouponsRecord(input) {
  return { id: input.id, state: "new", price: input.price ?? 0 };
}
