export function createCouriersRecord(input) {
  return { id: input.id, state: "new", amount: input.amount ?? 0 };
}
