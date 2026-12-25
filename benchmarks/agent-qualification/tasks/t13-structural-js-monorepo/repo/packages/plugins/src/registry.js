const handlers = new Map();

export function register(name, handler) {
  handlers.set(name, handler);
}

export function call(name, ...args) {
  const handler = handlers.get(name);
  if (!handler) throw new Error(`No handler for ${name}`);
  return handler(...args);
}
