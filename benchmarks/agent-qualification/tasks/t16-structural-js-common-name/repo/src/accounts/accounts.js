export function convertAccounts(value, { rates }) {
  return Math.round(value * rates.get("EUR"));
}
