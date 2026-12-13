// A local order book kept from two views of the same market, and the cost of sweeping it.
export type Level = [price: number, size: number];
export type Side = "buy" | "sell";
export interface Snapshot { time: number; bids: Level[]; asks: Level[] }
export interface Fill { filled: number; average: number; worst: number; levels: number; slippage: number; complete: boolean }

/**
 * The exchange sends 20 levels every few seconds and the best five about twice a second.
 * The fast view replaces the top of the slow one. Anything in the slow view that would sit inside or
 * across the fast view is stale and is dropped.
 */
export function merge(deep?: Snapshot, top?: Snapshot): Snapshot | undefined {
  if (!deep || !top || deep.time >= top.time) return deep ?? top;
  const lastBid = top.bids.at(-1)?.[0] ?? Infinity;
  const lastAsk = top.asks.at(-1)?.[0] ?? -Infinity;
  return {
    time: top.time,
    bids: [...top.bids, ...deep.bids.filter(([p]) => p < lastBid)],
    asks: [...top.asks, ...deep.asks.filter(([p]) => p > lastAsk)],
  };
}

export const mid = (b: Snapshot) => (b.bids[0][0] + b.asks[0][0]) / 2;

/** Walk one side of the book with a market order worth `notional` dollars. Slippage is in bp from the mid. */
export function sweep(book: Snapshot, side: Side, notional: number): Fill {
  const levels = side === "buy" ? book.asks : book.bids;
  let left = notional, shares = 0, used = 0, worst = levels[0][0];
  for (const [price, size] of levels) {
    if (left <= 0) break;
    const take = Math.min(left, price * size);
    shares += take / price;
    left -= take;
    worst = price;
    used++;
  }
  const filled = notional - Math.max(left, 0);
  const average = shares ? filled / shares : worst;
  return { filled, average, worst, levels: used, slippage: Math.abs(average / mid(book) - 1) * 1e4, complete: left <= 1e-6 };
}

/** Dollars resting between the mid and each price step, accumulated outwards. Column 0 is the step next to the mid. */
export function depth(book: Snapshot, side: Side, columns: number, step: number): number[] {
  const m = mid(book);
  const out = new Array<number>(columns).fill(0);
  for (const [price, size] of side === "buy" ? book.asks : book.bids) {
    const k = Math.ceil(Math.abs(price - m) / step - 1e-6) - 1;
    if (k < columns) out[Math.max(k, 0)] += price * size;
  }
  for (let k = 1; k < columns; k++) out[k] += out[k - 1];
  return out;
}

/** The smallest price step that shows the whole book in the given number of columns, never below the tick. */
export function priceStep(book: Snapshot, columns: number): number {
  let tick = Infinity;
  for (const s of [book.bids, book.asks]) for (let i = 1; i < s.length; i++) tick = Math.min(tick, Math.abs(s[i][0] - s[i - 1][0]));
  tick = Number(tick.toPrecision(2));
  const m = mid(book);
  const reach = Math.max(...[book.bids, book.asks].map((s) => Math.abs(s[Math.min(s.length, columns) - 1][0] - m)));
  return tick * Math.max(1, Math.ceil(reach / tick / columns - 0.1));
}

/** Round square values, so that the chart reads in familiar amounts. */
export function unitFor(total: number, rows: number, current = 0): number {
  if (current && total <= current * rows && total > current * rows * 0.55) return current;
  if (!(rows > 0 && Number.isFinite(total))) return current || 1000;
  for (let p = 1000; ; p *= 10) for (const k of [1, 2, 3, 4, 5, 6, 8]) if (k * p * rows >= total) return k * p;
}

/** Hyperliquid's equity oracle runs from Sunday 20:00 to Friday 20:00 in New York. */
export function oracleOff(now: Date): boolean {
  const part = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", hourCycle: "h23" }).formatToParts(now).map((p) => [p.type, p.value]));
  const hour = Number(part.hour);
  return part.weekday === "Sat" || (part.weekday === "Fri" && hour >= 20) || (part.weekday === "Sun" && hour < 20);
}
