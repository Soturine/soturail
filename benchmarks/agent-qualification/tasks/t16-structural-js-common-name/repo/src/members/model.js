export function createMembersRecord(input) {
  return { id: input.id, state: "new", price: input.price ?? 0 };
}
