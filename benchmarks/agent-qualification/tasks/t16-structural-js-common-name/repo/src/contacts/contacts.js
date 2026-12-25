export function convertContacts(value, { rates }) {
  return Math.round(value * rates.get("EUR"));
}
