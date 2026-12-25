import assert from "node:assert/strict";

const at = (file) => import(new URL(`../src/${file}`, import.meta.url).href);
const MIN = 60000, HOUR = 60 * MIN;
const T = Date.UTC(2026, 0, 10, 12);
const msg = (over = {}) => ({ id: "m1", kind: "news", channel: "email", recipient: { id: "r1", address: "ana@example.invalid", utcOffsetMinutes: -180 }, text: "hello there", createdAt: T, ...over });
const sent = (hoursAgo, kind = "news", recipientId = "r1") => ({ recipientId, kind, sentAt: T - hoursAgo * HOUR });
const ids = (groups) => groups.map((group) => group.map((message) => message.id).sort()).sort((a, b) => (a[0] < b[0] ? -1 : 1));

const items = {
  "quiet-hours": async () => {
    const { isQuiet } = await at("policy/quiet.js");
    const local = (h, m) => Date.UTC(2026, 0, 10, h + 3, m); // the recipient is at UTC-3
    assert.deepEqual([[20, 59], [21, 0], [2, 0], [7, 29], [7, 30]].map(([h, m]) => Boolean(isQuiet(msg(), local(h, m)))), [false, true, true, true, false]);
    assert.equal(Boolean(isQuiet(msg({ kind: "security" }), local(2, 0))), false);
  },
  "limit-3-in-24h": async () => {
    const { isLimited } = await at("policy/limit.js");
    assert.equal(Boolean(isLimited(msg(), [sent(1), sent(2)], T)), false);
    assert.equal(Boolean(isLimited(msg(), [sent(1), sent(2), sent(23)], T)), true);
    assert.equal(Boolean(isLimited(msg(), [sent(1), sent(2), sent(25)], T)), false);
    assert.equal(Boolean(isLimited(msg(), [sent(1), sent(2), sent(3, "news", "r2")], T)), false);
  },
  "limit-security-exempt": async () => assert.equal(Boolean((await at("policy/limit.js")).isLimited(msg({ kind: "security" }), [sent(1), sent(2), sent(3)], T)), false),
  "limit-security-not-counted": async () => assert.equal(Boolean((await at("policy/limit.js")).isLimited(msg(), [sent(1), sent(2), sent(3, "security")], T)), false),
  retry: async () => {
    const { afterFailure } = await at("delivery/retry.js");
    assert.deepEqual([1, 2, 3, 4].map(afterFailure), [2, 10, 45, "dead"]);
  },
  "log-format": async () => assert.equal((await at("delivery/log.js")).logLine("sent", msg()).trim(), "sent\tm1\tr1"),
  "log-privacy": async () => assert.doesNotMatch((await at("delivery/log.js")).logLine("failed", msg()), /example|ana@|hello/),
  "digest-by-channel": async () => assert.deepEqual(ids((await at("digest/group.js")).groupForDigest([msg({ id: "a", template: "x" }), msg({ id: "b", template: "y", createdAt: T + MIN }), msg({ id: "c", channel: "sms", createdAt: T + 2 * MIN })])), [["a", "b"], ["c"]]),
  "digest-window": async () => {
    const start = T + 10 * MIN;
    assert.deepEqual(ids((await at("digest/group.js")).groupForDigest([msg({ id: "a", createdAt: start }), msg({ id: "b", createdAt: start + 14 * MIN }), msg({ id: "c", createdAt: start + 16 * MIN })])), [["a", "b"], ["c"]]);
  },
  "submit-once": async () => {
    const { createStore } = await at("queue/store.js");
    const { submit } = await at("submit.js");
    const store = createStore();
    submit(store, msg());
    submit(store, msg());
    submit(store, msg({ id: "m2" }));
    assert.deepEqual(store.pending().map((message) => message.id), ["m1", "m2"]);
  }
};
export const NAMES = Object.keys(items);
if (process.argv[2]) await items[process.argv[2]]();
