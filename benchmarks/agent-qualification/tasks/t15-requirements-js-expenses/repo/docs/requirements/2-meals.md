# Meals

Extra fields: `people` (number of people including the employee, 1 when missing), `client` (true when a client was present), `alcohol` (part of the amount spent on alcohol, same currency as `amount`).

- M1. A meal is reimbursed up to 45.00 EUR per person. What exceeds the limit is not paid, with the reason `MEAL_CAPPED`. This does not change the decision.
- M2. With a client, the limit of M1 is 90.00 EUR per person.
- M3. Alcohol is not reimbursed and is taken off before the limit is applied, with the reason `ALCOHOL_EXCLUDED`.
- M4. With a client, alcohol is reimbursed up to 20 % of the claimed amount; only what exceeds that is taken off, and only then is there a reason.
