export function createAccountsRecord(input) {
  return { id: input.id, state: "new", owner: input.owner ?? null };
}
