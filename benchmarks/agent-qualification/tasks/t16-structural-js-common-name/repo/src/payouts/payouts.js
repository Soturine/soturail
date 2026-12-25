const cache = new Map();

export function cachedPayouts(key, compute) {
  if (!cache.has(key)) cache.set(key, compute(key));
  return cache.get(key);
}
