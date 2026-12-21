const assert = require("node:assert/strict");
const {
  execute,
  encodeCommand,
  encodeBulk,
  encodeSimple,
  encodeNil,
  encodeInteger,
  encodeArray,
  matchGlob,
  emptyStore,
  normalizeStore,
  PRESETS,
  MAX_KEYS
} = require("../projects/redis-server/redis-playground.js");

assert.equal(encodeBulk("OK"), "$2\r\nOK\r\n");
assert.equal(encodeSimple("PONG"), "+PONG\r\n");
assert.equal(encodeNil(), "$-1\r\n");
assert.equal(encodeInteger(2), ":2\r\n");
assert.equal(
  encodeCommand(["SET", "greeting", "hello"]),
  "*3\r\n$3\r\nSET\r\n$8\r\ngreeting\r\n$5\r\nhello\r\n"
);
assert.equal(encodeArray(["a", "b"]), "*2\r\n$1\r\na\r\n$1\r\nb\r\n");

assert.equal(matchGlob("maze:*", "maze:last"), true);
assert.equal(matchGlob("maze:*", "user:1"), false);
assert.equal(matchGlob("g?eeting", "greeting"), true);
assert.equal(matchGlob("gr?eting", "greeting"), true);
assert.equal(matchGlob("greet", "greeting"), false);

let store = emptyStore();
let snapshot = emptyStore();

let result = execute(store, snapshot, "PING");
assert.equal(result.display, "PONG");
assert.equal(result.responseResp, "+PONG\r\n");
assert.equal(result.requestResp, "*1\r\n$4\r\nPING\r\n");

result = execute(store, snapshot, "SET greeting hello");
store = result.store;
assert.equal(result.display, "OK");
assert.equal(store.greeting, "hello");
assert.match(result.requestResp, /^\*3\r\n\$3\r\nSET\r\n/);

result = execute(store, snapshot, "GET greeting");
assert.equal(result.display, "hello");
assert.equal(result.responseResp, "$5\r\nhello\r\n");

result = execute(store, snapshot, "GET missing");
assert.equal(result.display, "(nil)");
assert.equal(result.responseResp, "$-1\r\n");

result = execute(store, snapshot, "KEYS *");
assert.equal(result.display, "greeting");
assert.equal(result.responseResp, encodeArray(["greeting"]));

result = execute(store, snapshot, "KEYS g*");
assert.equal(result.display, "greeting");

result = execute(store, snapshot, "SAVE");
snapshot = result.snapshot;
assert.equal(snapshot.greeting, "hello");
assert.equal(result.display, "OK");

result = execute(store, snapshot, "DEL greeting");
store = result.store;
assert.equal(result.display, "1");
assert.equal(Object.hasOwn(store, "greeting"), false);
assert.equal(snapshot.greeting, "hello");

result = execute(store, snapshot, "CLEAR");
assert.equal(result.clear, true);

result = execute(store, snapshot, "HELP");
assert.match(result.display, /SAVE/);

const capped = emptyStore();
for (let i = 0; i < MAX_KEYS; i += 1) capped[`k${i}`] = "v";
result = execute(capped, emptyStore(), "SET overflow x");
assert.match(result.display, /limited/);

assert.equal(normalizeStore({ ok: "yes", bad: 12, "": "x" }).ok, "yes");
assert.equal(Object.keys(normalizeStore({ ok: "yes", bad: 12 })).length, 1);
assert.ok(PRESETS.length >= 5);

console.log("Redis playground command and RESP encoding tests passed.");
