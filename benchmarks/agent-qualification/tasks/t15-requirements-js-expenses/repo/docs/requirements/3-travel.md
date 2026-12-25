# Travel

Travel is `flight`, `hotel`, `mileage` and `taxi`. Extra fields: `cabin` and `hours` for flights, `nights` and `city` for hotels, `km` for mileage, `time` (`HH:MM`) for taxis.

- T1. A flight in `business` that takes less than 6 hours goes to review with `CABIN_NOT_ALLOWED`.
- T2. A hotel is reimbursed up to 180.00 EUR per night, with the reason `HOTEL_CAPPED` when that takes something off.
- T3. In London, Zurich and New York the limit of T2 is 260.00 EUR. Upper and lower case do not matter.
- T4. Mileage is reimbursed at 0.30 EUR per kilometre. The amount of the expense is ignored if there is one.
- T5. More than 500 km in one expense goes to review with `LONG_DRIVE`.
- T6. A taxi is reimbursed up to 40.00 EUR, with the reason `TAXI_CAPPED` when that takes something off. From 22:00 until before 06:00 there is no limit.
- T7. Travel without a `tripId` goes to review with `MISSING_TRIP`. Taxis are exempt.
