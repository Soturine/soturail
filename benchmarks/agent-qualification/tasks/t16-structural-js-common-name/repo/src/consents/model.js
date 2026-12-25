export function createConsentsRecord(input) {
  return { id: input.id, state: "new", amount: input.amount ?? 0 };
}
