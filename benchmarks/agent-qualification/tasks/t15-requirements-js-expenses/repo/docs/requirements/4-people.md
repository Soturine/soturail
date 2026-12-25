# People

These rules change the others for some people.

- P1. Contractors are reimbursed only for travel. Anything else is rejected with `NOT_ELIGIBLE`, except a meal with a client.
- P2. For contractors the limit of G3 is 30 days.
- P3. Directors need a receipt only over 100.00 EUR.
- P4. During probation, an expense over 500.00 EUR goes to review with `PROBATION_LIMIT`.
- P5. Directors may fly `business` from 4 hours.
- P6. An employee who is not active is rejected with `INACTIVE`, unless the expense is dated on or before `leftOn`.
- P7. An expense whose `approverId` is the employee goes to review with `SELF_APPROVAL`.
- P8. For mileage, G7 and P4 look at the reimbursable amount, because there is no claimed amount.
