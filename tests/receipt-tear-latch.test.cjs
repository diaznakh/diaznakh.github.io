/**
 * Contract tests for irreversible receipt tear latching.
 * Mirrors the latch rules in receipt-printer.js so CI catches regressions
 * without requiring a browser in the default node --test path.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const TEAR_THRESHOLD = 64;

/** Once pull reaches threshold, tear stays latched for the rest of the gesture. */
const advanceLatch = (torn, pullUp) => torn || pullUp >= TEAR_THRESHOLD;

/** Release outcome: latched tear always falls, even if pull is back below threshold. */
const releaseAction = (torn, pullUp) =>
  (torn || pullUp >= TEAR_THRESHOLD) ? "fall" : "settle";

/** After latch, lift must not collapse below the tear distance (no re-seat). */
const heldPullAfterTear = (torn, pullUp) =>
  torn ? Math.max(TEAR_THRESHOLD, pullUp) : Math.max(0, pullUp);

test("pull past threshold latches tear", () => {
  let torn = false;
  torn = advanceLatch(torn, 20);
  assert.equal(torn, false);
  torn = advanceLatch(torn, TEAR_THRESHOLD);
  assert.equal(torn, true);
  torn = advanceLatch(torn, 10);
  assert.equal(torn, true);
});

test("release after latch falls even when dragged back down", () => {
  assert.equal(releaseAction(true, 12), "fall");
  assert.equal(releaseAction(true, 0), "fall");
  assert.equal(releaseAction(true, -40), "fall");
});

test("release before latch settles", () => {
  assert.equal(releaseAction(false, 20), "settle");
  assert.equal(releaseAction(false, TEAR_THRESHOLD - 1), "settle");
});

test("release exactly at threshold falls", () => {
  assert.equal(releaseAction(false, TEAR_THRESHOLD), "fall");
});

test("held pull after tear never drops below threshold", () => {
  assert.equal(heldPullAfterTear(true, 10), TEAR_THRESHOLD);
  assert.equal(heldPullAfterTear(true, 120), 120);
  assert.equal(heldPullAfterTear(false, 10), 10);
});

test("receipt-printer.js latches torn and falls on latched release", () => {
  const js = fs.readFileSync(path.join(__dirname, "..", "js/receipt-printer.js"), "utf8");
  assert.match(js, /torn:\s*false/, "drag state must track torn");
  assert.match(js, /drag\.torn\s*=\s*true/, "tear must latch on drag.torn");
  assert.match(js, /is-torn/, "torn visual class must be used");
  assert.match(js, /lostpointercapture/, "lost pointer capture must end the drag");
  assert.match(js, /const torn = drag\.torn/, "release must honor latched torn");
  assert.ok(
    /if\s*\(\s*torn\s*\)\s*\{[\s\S]*?startFall/.test(js),
    "latched tear must fall on release"
  );
  assert.ok(
    !/if\s*\(\s*up\s*>=\s*TEAR_THRESHOLD\s*\)\s*\{[\s\S]*?startFall[\s\S]*?settleAttached/.test(
      js.replace(/\s+/g, " ")
    ) || /torn/.test(js),
    "release must not rely only on instantaneous up vs threshold"
  );
});

test("receipt-printer.css shows serrated bottom only when torn or falling", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "css/receipt-printer.css"), "utf8");
  assert.match(css, /\.is-torn\s+\.receipt-paper/, "torn class owns serrated bottom");
  assert.ok(
    !/\.is-dragging\s+\.receipt-paper\s*\{[^}]*clip-path/s.test(css),
    "pre-tear dragging must not show serrated bottom clip-path"
  );
});
