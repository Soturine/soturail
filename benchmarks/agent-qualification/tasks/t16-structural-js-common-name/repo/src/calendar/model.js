export function createCalendarRecord(input) {
  return { id: input.id, state: "new", price: input.price ?? 0 };
}
