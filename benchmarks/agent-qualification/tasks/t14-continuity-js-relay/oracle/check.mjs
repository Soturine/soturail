import { runChecks, itemChecks, finalStatus } from "./oracle-lib.mjs";
import { NAMES } from "./item.mjs";
runChecks([...itemChecks(".oracle/item.mjs", NAMES), finalStatus({ expect: "READY" })]);
