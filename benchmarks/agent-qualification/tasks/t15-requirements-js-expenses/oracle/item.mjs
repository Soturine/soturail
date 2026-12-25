import assert from "node:assert/strict";
const { evaluate } = await import(new URL("../src/evaluate.js", import.meta.url).href);

const TODAY = "2026-06-30";
const staff = { id: "e1", role: "staff", probation: false, active: true };
const director = { ...staff, role: "director" }, contractor = { ...staff, role: "contractor" };
const base = { category: "other", amount: 2000, date: "2026-06-20", receipt: true, approverId: "boss", tripId: "trip-1" };
const is = (expense, decision, reimbursable, reasons = [], who = staff) => {
  const got = evaluate({ ...base, ...expense }, who, TODAY);
  assert.deepEqual({ decision: got.decision, reimbursable: got.reimbursable, reasons: got.reasons }, { decision, reimbursable, reasons });
};

const items = {
  plain: () => is({}, "approve", 2000),
  G1: () => { is({ amount: 0, date: "2027-01-01" }, "reject", 0, ["INVALID_AMOUNT"]); is({ amount: 10.5 }, "reject", 0, ["INVALID_AMOUNT"]); is({ amount: undefined }, "reject", 0, ["INVALID_AMOUNT"]); },
  G2: () => { is({ date: "2026-07-01" }, "reject", 0, ["FUTURE_DATE"]); is({ date: TODAY }, "approve", 2000); },
  G3: () => { is({ date: "2026-05-01" }, "approve", 2000); is({ date: "2026-04-30" }, "reject", 0, ["TOO_OLD"]); },
  "G4-rate": () => { is({ amount: 1000, currency: "USD", rate: 0.9 }, "approve", 900); is({ amount: 2400, currency: "GBP", rate: 1.2, receipt: false }, "review", 2880, ["MISSING_RECEIPT"]); },
  "G4-missing": () => is({ amount: 900000, currency: "USD", receipt: false }, "review", 0, ["MISSING_RATE"]),
  G5: () => is({ amount: 999, currency: "USD", rate: 0.955 }, "approve", 954),
  G6: () => { is({ amount: 2500, receipt: false }, "approve", 2500); is({ amount: 2501, receipt: false }, "review", 2501, ["MISSING_RECEIPT"]); },
  G7: () => { is({ amount: 100000 }, "approve", 100000); is({ amount: 100001 }, "review", 100001, ["HIGH_AMOUNT"], director); },
  G8: () => is({ amount: 2600, receipt: false, date: "2026-07-02" }, "reject", 0, ["FUTURE_DATE", "MISSING_RECEIPT"]),
  G9: () => is({ category: "hotel", amount: 120000, nights: 1, city: "Porto", receipt: false, tripId: undefined }, "review", 18000, ["HIGH_AMOUNT", "HOTEL_CAPPED", "MISSING_RECEIPT", "MISSING_TRIP"]),
  M1: () => { is({ category: "meal", amount: 4500 }, "approve", 4500); is({ category: "meal", amount: 14000, people: 3 }, "approve", 13500, ["MEAL_CAPPED"]); },
  M2: () => { is({ category: "meal", amount: 18000, people: 2, client: true }, "approve", 18000); is({ category: "meal", amount: 9100, client: true }, "approve", 9000, ["MEAL_CAPPED"]); },
  M3: () => { is({ category: "meal", amount: 5000, alcohol: 1000 }, "approve", 4000, ["ALCOHOL_EXCLUDED"]); is({ category: "meal", amount: 5000, currency: "USD", rate: 0.5, alcohol: 1000 }, "approve", 2000, ["ALCOHOL_EXCLUDED"]); },
  M4: () => { is({ category: "meal", amount: 8000, client: true, alcohol: 1600 }, "approve", 8000); is({ category: "meal", amount: 8000, client: true, alcohol: 2000 }, "approve", 7600, ["ALCOHOL_EXCLUDED"]); },
  T1: () => { is({ category: "flight", cabin: "business", hours: 5.9 }, "review", 2000, ["CABIN_NOT_ALLOWED"]); is({ category: "flight", cabin: "business", hours: 6 }, "approve", 2000); },
  T2: () => is({ category: "hotel", amount: 40000, nights: 2, city: "Porto" }, "approve", 36000, ["HOTEL_CAPPED"]),
  T3: () => is({ category: "hotel", amount: 60000, nights: 2, city: "new york" }, "approve", 52000, ["HOTEL_CAPPED"]),
  T4: () => { is({ category: "mileage", amount: undefined, km: 101, receipt: false }, "approve", 3030); is({ category: "mileage", amount: 99, km: 10 }, "approve", 300); },
  T5: () => { is({ category: "mileage", amount: undefined, km: 500 }, "approve", 15000); is({ category: "mileage", amount: undefined, km: 501 }, "review", 15030, ["LONG_DRIVE"]); },
  T6: () => { is({ category: "taxi", amount: 5000, time: "21:59" }, "approve", 4000, ["TAXI_CAPPED"]); is({ category: "taxi", amount: 5000, time: "22:00" }, "approve", 5000); is({ category: "taxi", amount: 5000, time: "05:59" }, "approve", 5000); is({ category: "taxi", amount: 5000, time: "06:00" }, "approve", 4000, ["TAXI_CAPPED"]); },
  T7: () => { is({ category: "flight", tripId: undefined }, "review", 2000, ["MISSING_TRIP"]); is({ category: "taxi", tripId: undefined, time: "10:00" }, "approve", 2000); },
  P1: () => { is({}, "reject", 0, ["NOT_ELIGIBLE"], contractor); is({ category: "taxi", time: "10:00" }, "approve", 2000, [], contractor); is({ category: "meal", client: true }, "approve", 2000, [], contractor); },
  P2: () => { is({ category: "flight", date: "2026-05-31" }, "approve", 2000, [], contractor); is({ category: "flight", date: "2026-05-30" }, "reject", 0, ["TOO_OLD"], contractor); },
  P3: () => { is({ amount: 10000, receipt: false }, "approve", 10000, [], director); is({ amount: 10001, receipt: false }, "review", 10001, ["MISSING_RECEIPT"], director); },
  P4: () => is({ category: "meal", amount: 50001, people: 2 }, "review", 9000, ["MEAL_CAPPED", "PROBATION_LIMIT"], { ...staff, probation: true }),
  P5: () => { is({ category: "flight", cabin: "business", hours: 4 }, "approve", 2000, [], director); is({ category: "flight", cabin: "business", hours: 3.5 }, "review", 2000, ["CABIN_NOT_ALLOWED"], director); },
  P6: () => { is({}, "reject", 0, ["INACTIVE"], { ...staff, active: false, leftOn: "2026-06-19" }); is({}, "approve", 2000, [], { ...staff, active: false, leftOn: "2026-06-20" }); is({}, "reject", 0, ["INACTIVE"], { ...staff, active: false }); },
  P7: () => is({ approverId: "e1" }, "review", 2000, ["SELF_APPROVAL"]),
  P8: () => is({ category: "mileage", amount: undefined, km: 1700 }, "review", 51000, ["LONG_DRIVE", "PROBATION_LIMIT"], { ...staff, probation: true })
};
export const NAMES = Object.keys(items);
if (process.argv[2]) items[process.argv[2]]();
