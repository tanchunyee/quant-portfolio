import { test } from "node:test";
import assert from "node:assert/strict";
import { session, newYork, midnights, duration } from "./market-clock.ts";

const at = (s: string) => Date.parse(s);
const iso = (t: number) => new Date(t).toISOString().slice(0, 16) + "Z";
const show = (s: string) => { const x = session(at(s)); return [x.open, iso(x.since), iso(x.next)]; };

test("a Sunday looks back to Friday and ahead to Monday", () =>
  assert.deepEqual(show("2026-12-13T04:30:00Z"), [false, "2026-12-11T21:00Z", "2026-12-14T14:30Z"]));
test("the opening and closing bells belong to the new session", () => {
  assert.deepEqual(show("2026-12-14T14:29:59Z"), [false, "2026-12-11T21:00Z", "2026-12-14T14:30Z"]);
  assert.deepEqual(show("2026-12-14T14:30:00Z"), [true, "2026-12-11T21:00Z", "2026-12-14T21:00Z"]);
  assert.deepEqual(show("2026-12-14T21:00:00Z"), [false, "2026-12-14T21:00Z", "2026-12-15T14:30Z"]);
});
test("late evening in New York is still the same day", () =>
  assert.deepEqual(show("2026-12-16T03:00:00Z"), [false, "2026-12-15T21:00Z", "2026-12-16T14:30Z"]));
test("Christmas: an early close on Thursday, then a long weekend", () => {
  assert.deepEqual(show("2026-12-24T17:00:00Z"), [true, "2026-12-23T21:00Z", "2026-12-24T18:00Z"]);
  assert.deepEqual(show("2026-12-25T17:00:00Z"), [false, "2026-12-24T18:00Z", "2026-12-28T14:30Z"]);
});
test("the weekend the clocks go forward is an hour shorter", () => {
  assert.deepEqual(show("2027-03-14T12:00:00Z"), [false, "2027-03-12T21:00Z", "2027-03-15T13:30Z"]);
  assert.equal(iso(newYork("2027-03-14", 12)), "2027-03-14T16:00Z");
});
test("midnights are New York midnights", () =>
  assert.deepEqual(midnights(at("2026-12-11T21:00:00Z"), at("2026-12-13T04:30:00Z")).map(iso), ["2026-12-12T05:00Z"]));
test("durations read naturally", () => {
  assert.equal(duration(34 * 3_600_000), "1 day and 10 hours");
  assert.equal(duration(3_660_000), "1 hour and 1 minute");
  assert.equal(duration(48 * 3_600_000), "2 days");
});
