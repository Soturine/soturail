import { lineTotal } from "./line.js";

export { lineWeight as weightFor } from "./line.js";
export { roundMoney } from "./round.js";

export const amountFor = (line) => lineTotal(line).net;
