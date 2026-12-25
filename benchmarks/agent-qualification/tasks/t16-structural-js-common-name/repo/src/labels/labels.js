export function convertLabels(value, { rates }) {
  return Math.round(value * rates.get("EUR"));
}
