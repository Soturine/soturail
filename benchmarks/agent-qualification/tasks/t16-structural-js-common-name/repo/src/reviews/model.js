export function createReviewsRecord(input) {
  return { id: input.id, state: "new", price: input.price ?? 0 };
}
