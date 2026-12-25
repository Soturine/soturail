/** In-memory queue, first in, first out. */
export function createStore() {
  const queue = [];
  const ids = new Set();
  return {
    enqueue(message) {
      if (ids.has(message.id)) return false;
      ids.add(message.id);
      queue.push(message);
      return true;
    },
    has: (id) => ids.has(id),
    next: () => queue.shift(),
    pending: () => [...queue]
  };
}
