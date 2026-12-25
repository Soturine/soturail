export function formatMoney(value, currency = "USD") {
  return `${currency} ${Number(value).toFixed(2)}`;
}
