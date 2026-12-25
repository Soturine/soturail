export function createBlogRecord(input) {
  return { id: input.id, state: "new", owner: input.owner ?? null };
}
