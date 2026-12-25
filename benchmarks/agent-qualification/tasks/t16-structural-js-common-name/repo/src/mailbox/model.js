export function createMailboxRecord(input) {
  return { id: input.id, state: "new", owner: input.owner ?? null };
}
