export function submit(store, message) {
  if (store.has(message.id)) return false;
  return store.enqueue(message);
}
