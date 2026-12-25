export function createEventsRecord(input) {
  return { id: input.id, state: "new", owner: input.owner ?? null };
}
