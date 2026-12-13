import { test } from "node:test";
import assert from "node:assert/strict";
import { merge, sweep, depth, priceStep, unitFor, oracleOff, mid, type Snapshot } from "./order-book.ts";

const deep: Snapshot = { time: 1, bids: [[99, 1], [98, 2], [97, 3]], asks: [[101, 1], [102, 2], [103, 3]] };

test("a newer fast view replaces the top and keeps the rest", () => {
  const b = merge(deep, { time: 2, bids: [[99.5, 4], [98, 1]], asks: [[101, 9], [102, 1]] })!;
  assert.deepEqual(b.bids, [[99.5, 4], [98, 1], [97, 3]]);
  assert.deepEqual(b.asks, [[101, 9], [102, 1], [103, 3]]);
});
test("a price move never leaves the merged book crossed", () => {
  const b = merge(deep, { time: 2, bids: [[102, 1], [101.5, 1]], asks: [[102.5, 1], [104, 1]] })!;
  assert.ok(b.bids[0][0] < b.asks[0][0]);
  assert.deepEqual(b.asks, [[102.5, 1], [104, 1]]);
  assert.deepEqual(b.bids, [[102, 1], [101.5, 1], [99, 1], [98, 2], [97, 3]]);
});
test("an older fast view is ignored", () => assert.equal(merge(deep, { ...deep, time: 0 }), deep));
test("a market order pays the average of the levels it takes", () => {
  const f = sweep(deep, "buy", 101 + 102);
  assert.equal(f.levels, 2);
  assert.equal(f.average, 203 / 2);
  assert.ok(Math.abs(f.slippage - 150) < 1e-9);
  assert.ok(f.complete);
});
test("an order larger than the book is filled in part", () => {
  const f = sweep(deep, "sell", 1e6);
  assert.equal(f.filled, 99 + 196 + 291);
  assert.equal(f.complete, false);
});
test("depth accumulates away from the mid", () => {
  assert.equal(mid(deep), 100);
  assert.deepEqual(depth(deep, "buy", 4, 1), [101, 305, 614, 614]);
});
test("the price step is the tick unless the book is sparse", () => {
  assert.equal(priceStep(deep, 3), 1);
  assert.equal(priceStep({ time: 1, bids: [[90, 1], [89, 1], [60, 1]], asks: [[110, 1], [111, 1], [140, 1]] }, 4), 10);
});
test("square values are round and do not flicker", () => {
  assert.equal(unitFor(800_000, 16), 50_000);
  assert.equal(unitFor(500_000, 16, 50_000), 50_000);
  assert.equal(unitFor(900_000, 16, 50_000), 60_000);
  assert.equal(unitFor(NaN, 0), 1000);
});
test("oracle hours follow New York through daylight saving", () => {
  assert.equal(oracleOff(new Date("2026-12-12T00:59:00Z")), false); // Friday 19:59 EST
  assert.equal(oracleOff(new Date("2026-12-12T01:00:00Z")), true);
  assert.equal(oracleOff(new Date("2026-12-14T00:59:00Z")), true);
  assert.equal(oracleOff(new Date("2026-12-14T01:00:00Z")), false); // Sunday 20:00 EST
  assert.equal(oracleOff(new Date("2026-07-13T00:00:00Z")), false); // Sunday 20:00 EDT
});
