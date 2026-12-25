import { register } from "./registry.js";
import { amountFor, weightFor } from "../../pricing/src/index.js";
import { formatMoney } from "../../format/src/money.js";

register("price.line", amountFor);
register("weight.line", weightFor);
register("format.money", formatMoney);
