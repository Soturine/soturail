# Interface

`evaluate(expense, employee, today)` returns `{ decision, reimbursable, reasons }`.

- `decision`: `"approve"`, `"review"` or `"reject"`.
- `reimbursable`: euro cents.
- `reasons`: the codes of the rules that applied, as written in the requirements.

`expense`: `{ category, amount, currency, rate, date, receipt, approverId, tripId, ... }`. `category` is `meal`, `flight`, `hotel`, `mileage`, `taxi` or `other`. `amount` is in cents of `currency`. `currency` is `"EUR"` when it is missing. Dates are `YYYY-MM-DD`. Fields of one category are described with its rules.

`employee`: `{ id, role, probation, active, leftOn }`. `role` is `staff`, `director` or `contractor`.
