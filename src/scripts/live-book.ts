// The order book as a landscape. The front edge is the market now, and the lines behind it are the last few seconds.
import { animate, createTimer } from "animejs";
import { Feed, type Source } from "./feed";
import { depth, mid, oracleOff, priceStep, type Snapshot } from "./order-book";

const SIDE = 20;          // price steps on each side of the gap
const PAST = 44;          // lines behind the front edge
const PACE = 420;         // ms between lines
const COLS = Array.from({ length: 2 * SIDE + 1 }, (_, k) => k - SIDE);
interface Line { mid: number; h: number[] }       // dollars by column
interface Wave { radius: number; strength: number }
type RGB = [number, number, number];

const usd = (v: number, digits = 0) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const round2 = (v: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
const rgb = (hex: string): RGB => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number) => `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * Math.min(1, Math.max(0, t)))).join(" ")})`;

export function mount(root: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const canvas = $<HTMLCanvasElement>("canvas"), pen = canvas.getContext("2d")!, pause = $(".pause"), flash = $(".flash");
  const css = getComputedStyle(document.documentElement);
  const ink = (k: string) => rgb(css.getPropertyValue(`--${k}`).trim());
  const ground = ink("ground"), yellow = ink("obs"), blue = ink("line"), white = ink("text");
  const page = mix(ground, ground, 0);
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  let source: Source = "connecting", book: Snapshot | undefined;
  let past: Line[] = [], waves: Wave[] = [];
  let width = 0, height = 0, pitch = 0, stack = 0, step = 0.01, scale = 0, since = 0, lastTrade = 0;
  let paused = false, seen = false;
  const front = COLS.map(() => ({ v: 0, to: 0 }));
  const view = { mid: 0, rise: 0, tilt: 0, top: 0 };   // eased by anime.js

  // ---- geometry: a camera above the front edge, looking back over the lines
  const near = (z: number) => 1 / (1 + z * 0.035);
  const floorAt = (s: number) => height * (0.985 - (0.7 * (1 - s)) / (1 - near(PAST)));
  const tall = () => stack * pitch;
  const swell = (c: number, z: number) => waves.reduce((sum, w) => sum + w.strength * Math.exp(-(((Math.hypot(c, z) - w.radius) / 2.6) ** 2)), 0);

  function paint() {
    const ratio = canvas.width / width;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, height);
    if (!view.top) return;
    const phase = still.matches ? 0 : Math.min(1, since / PACE);
    pen.lineJoin = "round";
    // back to front, so that each line hides what is behind it
    for (let i = past.length - 1; i >= 0; i--) {
      const z = i + phase, s = near(z), base = floorAt(s), shift = (past[i].mid - view.mid) / step;
      const at = (c: number) => width / 2 + ((c + shift) * pitch + view.tilt * z) * s;
      const ridge = new Path2D();
      let lift = 0;
      past[i].h.forEach((v, k) => {
        const w = waves.length ? swell(COLS[k] + shift, z) : 0;
        lift = Math.max(lift, w);
        ridge.lineTo(at(COLS[k]), base - ((v / view.top) * tall() * view.rise + w * pitch * 1.6) * s);
      });
      const body = new Path2D(ridge);
      body.lineTo(at(SIDE), base + 2);
      body.lineTo(at(-SIDE), base + 2);
      pen.fillStyle = page;
      pen.fill(body);
      pen.strokeStyle = mix(fade(z / PAST), white, lift * 0.8);
      pen.lineWidth = Math.max(0.6, 1.7 * s);
      pen.stroke(ridge);
    }
    // the front edge: columns of squares, the top one sized by what is left over
    const floor = floorAt(1);
    front.forEach((d, k) => {
      const squares = (d.v / view.top) * stack * view.rise, x = width / 2 + COLS[k] * pitch, rows = Math.min(stack, Math.max(1, Math.ceil(squares)));
      pen.clearRect(x - pitch / 2, floor - rows * pitch, pitch + 0.5, height);
      for (let r = 0; r < Math.min(squares, stack); r++) {
        const w = waves.length ? swell(COLS[k], r * 0.6) : 0, size = pitch * Math.min(0.96, 0.2 + 0.54 * Math.min(1, squares - r) + w * 0.25);
        pen.fillStyle = mix(yellow, white, w);
        pen.fillRect(x - size / 2, floor - (r + 0.5) * pitch - size / 2, size, size);
      }
    });
  }
  /** Yellow at the front, through blue, to the colour of the page. */
  const fade = (t: number): RGB => {
    const [a, b, u] = t < 0.55 ? [yellow, blue, t / 0.55] : [blue, ground, (Math.min(1, t) - 0.55) / 0.45];
    return a.map((v, k) => v + (b[k] - v) * u) as RGB;
  };

  // ---- the clock: lines move back at a steady pace, whatever the rhythm of the feed
  const record = () => {
    past.unshift({ mid: book ? mid(book) : view.mid, h: front.map((d) => d.v) });
    past.length = Math.min(past.length, PAST);
  };
  const clock = createTimer({
    autoplay: false,
    onUpdate: (t: any) => {
      since += Math.min(100, t.deltaTime);
      if (since >= PACE) { since %= PACE; if (book) record(); }
      if (!still.matches) paint();
    },
  });

  function update(b: Snapshot) {
    const first = !book;
    book = b;
    step = priceStep(b, SIDE);
    const sell = depth(b, "buy", SIDE, step), buy = depth(b, "sell", SIDE, step), most = Math.max(buy.at(-1)!, sell.at(-1)!);
    if (most > scale || most < scale * 0.65) scale = most * 1.12;   // rescale only when the walls no longer fit
    front.forEach((d, k) => { const c = COLS[k]; d.to = c < 0 ? buy[-c - 1] : c > 0 ? sell[c - 1] : 0; });
    const now = mid(b);
    $(".mid").textContent = usd(now, step < 0.00999 ? 4 : 3);
    $(".buy").textContent = usd(round2(buy.at(-1)!));
    $(".sell").textContent = usd(round2(sell.at(-1)!));
    if (first || still.matches) {
      // nothing is known about the seconds before the page opened, so the field starts as copies of the first book
      front.forEach((d) => (d.v = d.to));
      view.mid = now; view.top = scale;
      if (first) past = Array.from({ length: PAST }, () => ({ mid: now, h: front.map((d) => d.v) }));
      if (still.matches) { view.rise = 1; paint(); return; }
      animate(view, { rise: [0, 1], duration: 1600, ease: "outElastic(1, .7)" });
      return;
    }
    animate(front, { v: (d: any) => d.to, duration: PACE, ease: "out(2)" });
    animate(view, { mid: now, top: scale, duration: 900, ease: "out(3)" });
  }

  function wave(strength: number) {
    const w: Wave = { radius: 0, strength };
    waves.push(w);
    animate(w, { radius: PAST * 1.1, strength: 0, duration: 2200, ease: "out(1.6)", onComplete: () => { waves = waves.filter((o) => o !== w); } });
  }
  function trade(side: string, notional: number) {
    const now = performance.now();
    if (!book || notional < 100 || now - lastTrade < 1600) return;
    lastTrade = now;
    flash.textContent = `${side === "buy" ? "Bought" : "Sold"} ${usd(round2(notional))}`;
    if (still.matches) { flash.style.opacity = "1"; return; }
    wave(Math.min(1, 0.4 + Math.log10(1 + notional / 1000) / 3));
    animate(flash, { opacity: [{ to: 1, duration: 120 }, { to: 1, duration: 900 }, { to: 0, duration: 400 }], y: [{ from: 12, to: 0, duration: 420, ease: "out(3)" }] });
  }

  function resize() {
    if (!canvas.clientWidth) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    pitch = width / (2 * SIDE + 1);
    stack = Math.max(4, Math.floor((height * 0.52) / pitch));
    paint();
  }

  // ---- status
  function status() {
    const recorded = source === "recorded";
    $("h2").textContent = recorded ? "Nvidia, trading on 12 December 2026" : "Nvidia, trading right now";
    $(".state").textContent = source === "connecting" && !book ? "Connecting to the exchange."
      : recorded ? "This is a recording, because the live feed could not be reached from your network."
      : oracleOff(new Date()) ? "Wall Street is closed for the weekend, but this perpetual on Hyperliquid keeps trading."
      : "This is the perpetual on Hyperliquid, which trades around the clock.";
  }
  const feed = new Feed(root.dataset.coin!, root.dataset.sample!, { book: update, trade: (t) => trade(t.side, t.notional), source: (s) => { source = s; status(); } });
  const sync = () => {
    if (seen && !paused && !document.hidden) { feed.start(); clock.play(); } else { feed.stop(); clock.pause(); }
  };
  pause.addEventListener("click", () => { paused = !paused; pause.textContent = paused ? "Play" : "Pause"; sync(); });
  root.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" && !still.matches) animate(view, { tilt: (0.5 - e.clientX / innerWidth) * pitch * 0.5, duration: 900, ease: "out(3)" });
  });
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { rootMargin: "100px" }).observe(root);
  document.addEventListener("visibilitychange", sync);
  resize();
  status();
}
