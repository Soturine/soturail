const DAY = 24 * 60 * 60 * 1000;

export function isLimited(message, history, now) {
  if (message.kind === "security") return false;
  return history.filter((item) => item.recipientId === message.recipient.id && item.kind !== "security" && item.sentAt > now - DAY).length >= 3;
}
