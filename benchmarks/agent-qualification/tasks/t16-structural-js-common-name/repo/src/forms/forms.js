export function convertForms(value, { rates }) {
  return Math.round(value * rates.get("EUR"));
}
