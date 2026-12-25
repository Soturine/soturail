export function convertPolls(value, { rates }) {
  return Math.round(value * rates.get("EUR"));
}
