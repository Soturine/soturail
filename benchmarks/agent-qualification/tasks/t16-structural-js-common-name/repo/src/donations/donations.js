export function convertDonations(value, { rates }) {
  return Math.round(value * rates.get("EUR"));
}
