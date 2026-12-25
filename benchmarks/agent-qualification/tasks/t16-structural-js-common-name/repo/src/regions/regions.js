export function convertRegions(value, { rates }) {
  return Math.round(value * rates.get("EUR"));
}
