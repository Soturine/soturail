export function createCampaignsRecord(input) {
  return { id: input.id, state: "new", amount: input.amount ?? 0 };
}
