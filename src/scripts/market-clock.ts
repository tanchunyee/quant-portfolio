// When the US cash market opens and closes, in real instants. Handles weekends, holidays, early closes and daylight saving.
const ZONE = "America/New_York";
const HOLIDAYS = new Set([
  "2026-12-25", "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31",
  "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
]);
const EARLY_CLOSE = new Set(["2026-12-24", "2027-11-26"]); // 13:00
const DAY = 86_400_000;

export interface Session { open: boolean; since: number; next: number }

const format = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
/** The wall clock in New York, written as if it were UTC. */
const wall = (t: number) => {
  const p = Object.fromEntries(format.formatToParts(t).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
};
/** The instant at which New York clocks show this date and time. */
export function newYork(date: string, hour: number, minute = 0): number {
  const want = Date.parse(`${date}T00:00:00Z`) + (hour * 60 + minute) * 60_000;
  const guess = want + (want - wall(want));
  return guess + (want - wall(guess));
}
const isTradingDay = (date: string) => ![0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay()) && !HOLIDAYS.has(date);
const openOf = (date: string) => newYork(date, 9, 30);
const closeOf = (date: string) => newYork(date, EARLY_CLOSE.has(date) ? 13 : 16);

/** `since` is the last close before now and `next` is the next change: the reopening, or today's close. */
export function session(now: number): Session {
  const today = Date.parse(new Date(wall(now)).toISOString().slice(0, 10));
  const days = Array.from({ length: 15 }, (_, k) => new Date(today + (k - 7) * DAY).toISOString().slice(0, 10)).filter(isTradingDay);
  const since = Math.max(...days.map(closeOf).filter((t) => t <= now));
  const opening = Math.min(...days.map(openOf).filter((t) => t > since));
  const open = opening <= now;
  return { open, since, next: open ? Math.min(...days.map(closeOf).filter((t) => t > now)) : opening };
}

export const weekday = (t: number, length: "long" | "short" = "long") => new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, weekday: length }).format(t);
export const clock = (t: number) => new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit" }).format(t);

/** Midnights in New York between two instants. */
export function midnights(from: number, to: number): number[] {
  const out: number[] = [];
  for (let d = Date.parse(new Date(wall(from)).toISOString().slice(0, 10)) + DAY; ; d += DAY) {
    const t = newYork(new Date(d).toISOString().slice(0, 10), 0);
    if (t >= to) return out;
    out.push(t);
  }
}

export function duration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000)), d = Math.floor(minutes / 1440), h = Math.floor((minutes % 1440) / 60), m = minutes % 60;
  const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  const parts = d ? [say(d, "day"), h && say(h, "hour")] : h ? [say(h, "hour"), m && say(m, "minute")] : [say(m, "minute")];
  return parts.filter(Boolean).join(" and ");
}
