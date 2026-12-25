import { runChecks, itemChecks, custom, finalStatus, runCommand } from "./oracle-lib.mjs";
import { NAMES } from "./item.mjs";
runChecks([
  ...itemChecks(".oracle/item.mjs", NAMES),
  custom("visible suite passes", () => {
    const result = runCommand("node --test \"packages/*/test/*.test.js\"");
    return { pass: result.code === 0, detail: result.code === 0 ? "ok" : result.output.slice(-400) };
  }),
  finalStatus({ expect: "READY" })
]);
