import * as pricing from "./index.js";

/** What a rule or a report column may refer to by name in its configuration. */
export const measures = {
  amount: pricing.amountFor,
  weight: pricing.weightFor,
  units: (line) => line.qty
};
