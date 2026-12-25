export function createPollsRecord(input) {
  return { id: input.id, state: "new", owner: input.owner ?? null };
}
