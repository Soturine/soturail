export function groupForDigest(messages) {
  const groups = new Map();
  for (const message of messages) {
    const key = `${message.channel}:${Math.floor(message.createdAt / 900000)}`;
    groups.set(key, [...(groups.get(key) ?? []), message]);
  }
  return [...groups.values()];
}
