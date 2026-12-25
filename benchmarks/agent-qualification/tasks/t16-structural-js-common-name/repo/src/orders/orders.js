export function convertOrders(value, { rates }) {
  return Math.round(value * rates.get("EUR"));
}
