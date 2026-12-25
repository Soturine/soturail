export function convertMailbox(value, { rates }) {
  return Math.round(value * rates.get("EUR"));
}
