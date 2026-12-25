# General rules

- G1. An amount that is not a positive integer is rejected with `INVALID_AMOUNT`. No other rule is evaluated and this is the only reason. Mileage has no amount and is exempt from this rule.
- G2. An expense dated after today is rejected with `FUTURE_DATE`.
- G3. An expense older than 60 days is rejected with `TOO_OLD`. The 60th day is still accepted.
- G4. An amount in another currency is multiplied by `rate` before any other rule looks at it. If `rate` is missing, the decision is review with `MISSING_RATE`, nothing is reimbursable, and the rules that depend on an amount are skipped.
- G5. The reimbursable amount is rounded down to whole cents, once, at the end.
- G6. An expense over 25.00 EUR without a receipt goes to review with `MISSING_RECEIPT`. Mileage never needs a receipt.
- G7. An expense over 1000.00 EUR goes to review with `HIGH_AMOUNT`, whoever sent it.
- G8. The decision is the most severe one of all rules that applied: reject, then review, then approve. A rejected expense reimburses 0; an expense in review keeps the amount that would be paid.
- G9. Reasons are in alphabetical order and without duplicates.

Limits on the amount (G6, G7 and P4) look at the claimed amount, before any cap or exclusion.
