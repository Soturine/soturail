const WINDOW = 15 * 60000;

export function groupForDigest(messages) {
  const groups = [];
  const open = new Map();
  for (const message of [...messages].sort((a, b) => a.createdAt - b.createdAt)) {
    let group = open.get(message.channel);
    if (!group || message.createdAt - group[0].createdAt >= WINDOW) {
      group = [];
      open.set(message.channel, group);
      groups.push(group);
    }
    group.push(message);
  }
  return groups;
}
