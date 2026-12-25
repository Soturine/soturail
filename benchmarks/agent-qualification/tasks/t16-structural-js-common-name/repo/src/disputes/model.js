export function createDisputesRecord(input) {
  return { id: input.id, state: "new", price: input.price ?? 0 };
}
