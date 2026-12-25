const cache = new Map();

export function cachedHistory(key, compute) {
  if (!cache.has(key)) cache.set(key, compute(key));
  return cache.get(key);
}
