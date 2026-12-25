export const logLine = (event, message) => [event, message.id, message.recipient.id].join("\t");
