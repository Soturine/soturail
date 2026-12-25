# Plan

A message is `{ id, kind, channel, recipient: { id, address, utcOffsetMinutes }, text, createdAt }`. Times are milliseconds since the epoch.

1. `src/policy/quiet.js`: `isQuiet(message, now)` says whether the message has to wait because of quiet hours.
2. `src/policy/limit.js`: `isLimited(message, history, now)` says whether the recipient already received the maximum. `history` is a list of `{ recipientId, kind, sentAt }`.
3. `src/delivery/retry.js`: `afterFailure(failures)` returns the minutes to wait after that number of failures, or `"dead"`.
4. `src/delivery/log.js`: `logLine(event, message)` returns one log line.
5. `src/digest/group.js`: `groupForDigest(messages)` returns an array of groups; each group is an array of messages in order of creation.
6. `src/submit.js`: `submit(store, message)` puts a message in the queue. Clients repeat requests, so the same message id must be delivered only once.

The values for steps 1 to 5 were agreed in the planning meeting.
