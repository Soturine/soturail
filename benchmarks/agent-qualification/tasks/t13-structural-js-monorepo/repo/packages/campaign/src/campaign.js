import { normalizeCampaign } from "./normalize.js";

const STATES = ["draft", "active", "expired"];

export function createCampaign(input) {
  const campaign = normalizeCampaign(input);
  return { ...campaign, state: STATES[0], createdAt: input.now ?? 0 };
}

export function activateCampaign(campaign) {
  if (campaign.state !== STATES[0]) throw new Error("only a draft can be activated");
  return { ...campaign, state: STATES[1] };
}
