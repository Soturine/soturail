export function createHistoryRecord(input) {
  return { id: input.id, state: "new", owner: input.owner ?? null };
}
