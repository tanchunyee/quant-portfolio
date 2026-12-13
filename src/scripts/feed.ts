// Hyperliquid's public market data, with a short recording as a fallback when the socket is blocked.
import { merge, type Level, type Side, type Snapshot } from "./order-book";

export interface Trade { side: Side; notional: number }
export type Source = "connecting" | "live" | "recorded";
interface Handlers { book(b: Snapshot): void; trade(t: Trade): void; source(s: Source): void }
type Recorded = [number, "b", Level[], Level[]] | [number, "t", [string, number, number][]];
type Raw = { px: string; sz: string };

const URL = "wss://api.hyperliquid.xyz/ws";
const PATIENCE = 5000; // ms without a book before the recording starts
const MAX_WAIT = 60000;

export class Feed {
  private socket?: WebSocket;
  private deep?: Snapshot;
  private top?: Snapshot;
  private timers = new Set<number>();
  private tape?: Recorded[];
  private running = false;
  private live = false;
  private wait = 1000;
  constructor(private coin: string, private sample: string, private on: Handlers) {}

  start() {
    if (this.running) return;
    this.running = true;
    this.on.source("connecting");
    this.connect();
    this.after(PATIENCE, () => { if (!this.live) this.replay(); });
  }

  stop() {
    this.running = this.live = false;
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    const s = this.socket;
    this.socket = undefined;
    s?.close();
  }

  private after(ms: number, f: () => void) {
    const id = window.setTimeout(() => { this.timers.delete(id); f(); }, ms);
    this.timers.add(id);
  }

  private connect() {
    let s: WebSocket;
    try { s = new WebSocket(URL); } catch { return; }
    this.socket = s;
    let history = true; // the first trades message repeats old trades
    s.onopen = () => {
      for (const sub of [{ type: "l2Book" }, { type: "l2Book", fast: true }, { type: "trades" }])
        s.send(JSON.stringify({ method: "subscribe", subscription: { ...sub, coin: this.coin } }));
      const ping = () => { if (this.socket === s) { s.send(JSON.stringify({ method: "ping" })); this.after(30000, ping); } };
      this.after(30000, ping);
    };
    s.onmessage = (e) => {
      if (this.socket !== s) return;
      const m = JSON.parse(e.data);
      if (m.channel === "l2Book") {
        const [bids, asks] = m.data.levels.map((side: Raw[]) => side.map((l): Level => [+l.px, +l.sz]));
        if (!this.live) { this.live = true; this.wait = 1000; this.deep = this.top = undefined; this.on.source("live"); }
        this.take({ time: m.data.time, bids, asks });
      } else if (m.channel === "trades") {
        if (history) { history = false; return; }
        this.report(m.data.map((t: Raw & { side: string }) => [t.side, +t.px, +t.sz]));
      }
    };
    s.onclose = () => {
      if (this.socket !== s) return;
      const dropped = this.live;
      this.live = false;
      if (dropped) { this.on.source("connecting"); this.after(PATIENCE, () => { if (!this.live) this.replay(); }); }
      this.after(this.wait, () => this.connect());
      this.wait = Math.min(this.wait * 2, MAX_WAIT);
    };
  }

  /** One order often fills against several others, so the fills in a message are added up. */
  private report(fills: [string, number, number][]) {
    const total = (s: string) => fills.reduce((sum, f) => sum + (f[0] === s ? f[1] * f[2] : 0), 0);
    const bought = total("B"), sold = total("A");
    if (bought + sold > 0) this.on.trade(bought >= sold ? { side: "buy", notional: bought } : { side: "sell", notional: sold });
  }

  private take(b: Snapshot) {
    if (!b.bids.length || !b.asks.length) return;
    if (b.bids.length <= 5 && b.asks.length <= 5) this.top = b; else this.deep = b;
    const book = this.deep && merge(this.deep, this.top); // wait for the full depth before drawing
    if (book) this.on.book(book);
  }

  private async replay() {
    try { this.tape ??= await (await fetch(this.sample)).json(); } catch { return; }
    if (!this.running || this.live) return;
    this.deep = this.top = undefined;
    this.on.source("recorded");
    const tape = this.tape!;
    const step = (k: number) => {
      if (this.live) return;
      if (k === tape.length) { this.deep = this.top = undefined; step(0); return; }
      const e = tape[k];
      if (e[1] === "b") this.take({ time: e[0], bids: e[2], asks: e[3] });
      else this.report(e[2]);
      this.after(k + 1 < tape.length ? tape[k + 1][0] - e[0] : 500, () => step(k + 1));
    };
    step(0);
  }
}
