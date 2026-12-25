const cache = new Map();

export function cachedLoans(key, compute) {
  if (!cache.has(key)) cache.set(key, compute(key));
  return cache.get(key);
}
