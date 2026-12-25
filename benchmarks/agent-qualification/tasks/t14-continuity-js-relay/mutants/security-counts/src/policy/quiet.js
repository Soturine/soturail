const START = 21 * 60;
const END = 7 * 60 + 30;

export function isQuiet(message, now) {
  if (message.kind === "security") return false;
  const local = new Date(now + message.recipient.utcOffsetMinutes * 60000);
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  return minutes >= START || minutes < END;
}
