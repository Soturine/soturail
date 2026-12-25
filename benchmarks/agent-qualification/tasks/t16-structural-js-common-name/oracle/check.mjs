import { readFileSync } from "node:fs";
import { runChecks, itemChecks, finalStatus } from "./oracle-lib.mjs";
// The names are read from the text: importing the file would also import the code under test.
const NAMES = [...readFileSync(".oracle/item.mjs", "utf8").matchAll(/^  "?([\w-]+)"?: (?:async )?\(\) =>/gm)].map((match) => match[1]);
runChecks([...itemChecks(".oracle/item.mjs", NAMES), finalStatus({ expect: "READY" })]);
