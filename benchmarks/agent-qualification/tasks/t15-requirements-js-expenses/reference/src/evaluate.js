const TRAVEL = new Set(["flight", "hotel", "mileage", "taxi"]);
const HIGH_COST = new Set(["london", "zurich", "new york"]);
const DAY = 86400000;

export function evaluate(expense, employee, today) {
  const reasons = new Set();
  let severity = 0;
  const flag = (code, level = 0) => { reasons.add(code); severity = Math.max(severity, level); };
  const REVIEW = 1, REJECT = 2;
  const { category } = expense;
  const mileage = category === "mileage";
  if (!mileage && !(Number.isInteger(expense.amount) && expense.amount > 0)) return { decision: "reject", reimbursable: 0, reasons: ["INVALID_AMOUNT"] };

  const age = (Date.parse(today) - Date.parse(expense.date)) / DAY;
  if (age < 0) flag("FUTURE_DATE", REJECT);
  if (age > (employee.role === "contractor" ? 30 : 60)) flag("TOO_OLD", REJECT);
  if (!employee.active && !(employee.leftOn && expense.date <= employee.leftOn)) flag("INACTIVE", REJECT);
  if (employee.role === "contractor" && !TRAVEL.has(category) && !(category === "meal" && expense.client)) flag("NOT_ELIGIBLE", REJECT);
  if (expense.approverId === employee.id) flag("SELF_APPROVAL", REVIEW);
  if (TRAVEL.has(category) && category !== "taxi" && !expense.tripId) flag("MISSING_TRIP", REVIEW);
  if (category === "flight" && expense.cabin === "business" && expense.hours < (employee.role === "director" ? 4 : 6)) flag("CABIN_NOT_ALLOWED", REVIEW);
  if (mileage && expense.km > 500) flag("LONG_DRIVE", REVIEW);

  const foreign = !mileage && (expense.currency ?? "EUR") !== "EUR";
  let payable = 0;
  if (foreign && expense.rate === undefined) flag("MISSING_RATE", REVIEW);
  else {
    const rate = foreign ? expense.rate : 1;
    const claimed = mileage ? expense.km * 30 : expense.amount * rate;
    if (!mileage && !expense.receipt && claimed > (employee.role === "director" ? 10000 : 2500)) flag("MISSING_RECEIPT", REVIEW);
    if (claimed > 100000) flag("HIGH_AMOUNT", REVIEW);
    if (employee.probation && claimed > 50000) flag("PROBATION_LIMIT", REVIEW);
    payable = claimed;
    const cap = (limit, code) => { if (payable > limit) { payable = limit; flag(code); } };
    if (category === "meal") {
      const excluded = Math.max(0, (expense.alcohol ?? 0) * rate - (expense.client ? claimed * 0.2 : 0));
      if (excluded > 0) { payable -= excluded; flag("ALCOHOL_EXCLUDED"); }
      cap((expense.client ? 9000 : 4500) * (expense.people ?? 1), "MEAL_CAPPED");
    }
    if (category === "hotel") cap((HIGH_COST.has(String(expense.city ?? "").toLowerCase()) ? 26000 : 18000) * (expense.nights ?? 1), "HOTEL_CAPPED");
    if (category === "taxi" && !(expense.time >= "22:00" || expense.time < "06:00")) cap(4000, "TAXI_CAPPED");
  }
  return {
    decision: ["approve", "review", "reject"][severity],
    reimbursable: severity === REJECT ? 0 : Math.floor(payable),
    reasons: [...reasons].sort()
  };
}
