// History and live prices for a set of perpetuals, straight from Hyperliquid's public API.
export const NAMES: Record<string, string> = {
  NVDA: "Nvidia", TSLA: "Tesla", AAPL: "Apple", MSFT: "Microsoft", AMZN: "Amazon", GOOGL: "Alphabet", META: "Meta", AMD: "AMD", INTC: "Intel", MU: "Micron",
  AVGO: "Broadcom", ORCL: "Oracle", NFLX: "Netflix", PLTR: "Palantir", COIN: "Coinbase", MRVL: "Marvell", HOOD: "Robinhood", COST: "Costco", CRCL: "Circle", NET: "Cloudflare",
};
export type Point = [time: number, change: number]; // change since the close, in percent
export interface Series { ticker: string; base: number; points: Point[] }
interface Candle { t: number; T: number; o: string; c: string }

const API = "api.hyperliquid.xyz", DEX = "xyz:", HOUR = 3_600_000;

/** Candles since the close, each as a change from the last price before it. */
async function history(ticker: string, since: number, now: number, signal: AbortSignal): Promise<Series | undefined> {
  const hours = (now - since) / HOUR, interval = hours < 25 ? "5m" : hours < 70 ? "15m" : "30m";
  const r = await fetch(`https://${API}/info`, {
    method: "POST", signal, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "candleSnapshot", req: { coin: DEX + ticker, interval, startTime: since - 3 * HOUR, endTime: now } }),
  });
  if (!r.ok) throw new Error(String(r.status));
  const candles: Candle[] = await r.json();
  const before = candles.filter((c) => c.T <= since), after = candles.filter((c) => c.t >= since);
  const base = Number(before.at(-1)?.c ?? after[0]?.o);
  if (!base || !after.length) return;
  return { ticker, base, points: [[since, 0], ...after.map((c): Point => [Math.min(c.T, now), (Number(c.c) / base - 1) * 100])] };
}

export async function load(since: number, signal: AbortSignal): Promise<Series[]> {
  const key = "since-close", now = Date.now();
  try { // a visitor who comes back to the page within a few minutes does not need to load it all again
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (saved?.since === since && now - saved.now < 5 * 60_000) return saved.series;
  } catch { /* storage can be blocked */ }
  const all = await Promise.allSettled(Object.keys(NAMES).map((t) => history(t, since, now, signal)));
  const series = all.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
  if (series.length < all.length / 2) throw new Error("too few series");
  try { sessionStorage.setItem(key, JSON.stringify({ since, now, series })); } catch { /* as above */ }
  return series;
}

/** Mid prices about once a second for each ticker, until the returned function is called. */
export function stream(tickers: string[], on: (ticker: string, price: number) => void): () => void {
  let socket: WebSocket | undefined, timer = 0, beat = 0, wait = 1000, ended = false;
  const connect = () => {
    const s = (socket = new WebSocket(`wss://${API}/ws`));
    s.onopen = () => {
      wait = 1000;
      tickers.forEach((t) => s.send(JSON.stringify({ method: "subscribe", subscription: { type: "activeAssetCtx", coin: DEX + t } })));
      beat = window.setInterval(() => s.send(JSON.stringify({ method: "ping" })), 30_000);
    };
    s.onmessage = (e) => {
      const m = JSON.parse(e.data), price = Number(m.data?.ctx?.midPx);
      if (m.channel === "activeAssetCtx" && price) on(m.data.coin.slice(DEX.length), price);
    };
    s.onclose = () => {
      clearInterval(beat);
      if (ended) return;
      timer = window.setTimeout(connect, wait);
      wait = Math.min(wait * 2, 60_000);
    };
  };
  connect();
  return () => { ended = true; clearTimeout(timer); clearInterval(beat); socket?.close(); };
}
