export function convertBlog(value, { rates }) {
  return Math.round(value * rates.get("EUR"));
}
