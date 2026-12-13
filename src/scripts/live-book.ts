// Draws the order book as a grid of squares and lets the reader sweep it with a hypothetical order.
import { animate, createTimeline } from "animejs";
import { Feed, type Source } from "./feed";
import { depth, mid, oracleOff, priceStep, sweep, unitFor, type Side, type Snapshot } from "./order-book";

const PER_SIDE = 20;
interface Cell { c: number; r: number; v: number; to: number; lift: number; mine: boolean }
interface Wave { c: number; radius: number; strength: number }

const usd = (v: number, digits = 0) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const round2 = (v: number) => { const p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };

export function mount(root: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const canvas = $<HTMLCanvasElement>("canvas"), pen = canvas.getContext("2d")!;
  const slider = $<HTMLInputElement>("input[type=range]"), run = $<HTMLButtonElement>(".run"), pause = $<HTMLButtonElement>(".pause");
  const css = getComputedStyle(document.documentElement);
  const ink = Object.fromEntries(["rule", "line", "obs", "sim"].map((k) => [k, css.getPropertyValue(`--${k}`).trim()]));
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  let book: Snapshot | undefined, source: Source = "connecting";
  let cells: Cell[] = [], waves: Wave[] = [], rows = 0, pitch = 0;
  let step = 0, unit = 0, cum = { buy: [] as number[], sell: [] as number[] };
  let busy = false, paused = false, seen = false, queued = false, lastWave = 0;
  const order = { side: "buy" as Side, notional: 250_000 };
  const sideOf = (c: number): Side => (c > 0 ? "buy" : "sell");

  // ---- drawing
  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; paint(); });
  }
  function paint() {
    const ratio = canvas.width / canvas.clientWidth;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    const floor = rows * pitch;
    for (const d of cells) {
      let swell = 0;
      for (const w of waves) swell += w.strength * Math.exp(-(((Math.hypot(d.c - w.c, d.r) - w.radius) / 1.6) ** 2));
      const v = Math.max(0, d.v);
      const size = pitch * Math.min(0.96, (v > 0.02 ? 0.22 + 0.5 * v : 0.12) + swell * 0.36);
      const x = (d.c + PER_SIDE + 0.5) * pitch - size / 2, y = floor - (d.r + 0.5 + d.lift) * pitch - size / 2;
      if (d.mine && v > 0.02) {
        const w = Math.min(1.5, size / 4);
        pen.strokeStyle = ink.sim; pen.lineWidth = w;
        pen.strokeRect(x + w / 2, y + w / 2, size - w, size - w);
      } else {
        pen.fillStyle = v > 0.02 ? ink.obs : swell > 0.12 ? ink.line : ink.rule;
        pen.fillRect(x, y, size, size);
      }
    }
  }
  function ripple(c: number, strength: number) {
    if (still.matches) return;
    const w: Wave = { c, radius: 0, strength };
    waves.push(w);
    animate(w, { radius: PER_SIDE * 1.8, strength: 0, duration: 1500, ease: "out(2)", onUpdate: draw, onComplete: () => { waves = waves.filter((o) => o !== w); draw(); } });
  }

  // ---- layout
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    pitch = w / (2 * PER_SIDE + 1);
    const n = Math.floor(h / pitch);
    if (n !== rows) {
      rows = n; unit = 0; busy = false;
      cells = [];
      for (let c = -PER_SIDE; c <= PER_SIDE; c++) if (c) for (let r = 0; r < rows; r++) cells.push({ c, r, v: 0, to: 0, lift: 0, mine: false });
      if (book) update(book);
    }
    draw();
  }

  // ---- data
  function update(b: Snapshot) {
    const first = !book;
    book = b;
    step = priceStep(b, PER_SIDE);
    cum = { buy: depth(b, "buy", PER_SIDE, step), sell: depth(b, "sell", PER_SIDE, step) };
    const before = unit;
    unit = unitFor(Math.max(cum.buy.at(-1)!, cum.sell.at(-1)!), rows, unit);
    const changed = cells.filter((d) => {
      const to = Math.min(1, Math.max(0, cum[sideOf(d.c)][Math.abs(d.c) - 1] / unit - d.r));
      if (Math.abs(to - d.to) < 0.01) return false;
      d.to = to;
      return true;
    });
    if (!busy) settle(changed, first);
    if (first) ripple(0, 1);
    if (before !== unit) $(".unit").textContent = usd(unit);
    $(".step").textContent = step < 0.00999 ? usd(step, 3) : step < 0.995 ? `${Math.round(step * 100)} cent${step > 0.011 ? "s" : ""}` : usd(step, 2);
    const m = mid(b);
    $(".mid").textContent = usd(m, 3);
    $(".low").textContent = usd(m - PER_SIDE * step, 2);
    $(".high").textContent = usd(m + PER_SIDE * step, 2);
    quote();
  }
  function settle(list: Cell[], first = false) {
    if (still.matches) { list.forEach((d) => (d.v = d.to)); draw(); return; }
    if (list.length) animate(list, { v: (d: any) => d.to, duration: first ? 900 : 450, delay: (d: any) => (first ? (Math.abs(d.c) + d.r) * 22 : Math.abs(d.c) * 8), ease: "out(3)", onUpdate: draw });
  }

  // ---- the hypothetical order
  const taken = () => {
    const f = sweep(book!, order.side, order.notional);
    const reach = Math.min(PER_SIDE, Math.max(1, Math.ceil(Math.abs(f.worst - mid(book!)) / step - 1e-6)));
    return cells.filter((d) => sideOf(d.c) === order.side && Math.abs(d.c) <= reach && d.r * unit < Math.min(f.filled, cum[order.side][Math.abs(d.c) - 1]));
  };
  function quote() {
    if (!book) return;
    const f = sweep(book, order.side, order.notional);
    const buy = order.side === "buy";
    $(".size").textContent = usd(order.notional);
    slider.setAttribute("aria-valuetext", usd(order.notional));
    $(".quote").innerHTML = f.complete
      ? `${buy ? "Buying" : "Selling"} ${usd(order.notional)} now would take ${f.levels} price level${f.levels === 1 ? "" : "s"}, at an average of ${usd(f.average, 3)}. That is <strong>${f.slippage.toFixed(1)}&nbsp;bp</strong> ${buy ? "above" : "below"} the mid, before fees.`
      : `The ${f.levels} visible levels hold only ${usd(round2(f.filled))} on this side. Taking all of it would cost <strong>${f.slippage.toFixed(1)}&nbsp;bp</strong> against the mid, before fees.`;
    if (busy) return;
    cells.forEach((d) => (d.mine = false));
    taken().forEach((d) => (d.mine = true));
    draw();
  }
  function setOrder(side: Side, notional: number) {
    order.side = side;
    order.notional = Math.min(5e6, Math.max(1000, round2(notional)));
    slider.value = String(Math.log10(order.notional));
    $<HTMLInputElement>(`input[value=${side}]`).checked = true;
    quote();
  }
  function execute() {
    if (!book || busy) return;
    const list = taken();
    if (!list.length) return;
    busy = true;
    const done = () => {
      cells.forEach((d) => { d.mine = false; d.lift = 0; });
      busy = false;
      settle(cells.filter((d) => Math.abs(d.v - d.to) > 0.005));
      quote();
    };
    if (still.matches) { list.forEach((d) => (d.v = 0)); draw(); setTimeout(done, 1200); return; }
    const sign = order.side === "buy" ? 1 : -1;
    ripple(sign, 1);
    createTimeline({ onUpdate: draw, onComplete: done })
      .add(list, { v: 0, lift: (d: any) => 1.5 + (d.r % 3), duration: 520, delay: (d: any) => Math.abs(d.c) * 34 + d.r * 12, ease: "in(2)" })
      .call(() => list.forEach((d) => { d.mine = false; d.lift = 0; }))
      .add(list, { v: (d: any) => d.to, duration: 700, delay: (d: any) => (PER_SIDE - Math.abs(d.c)) * 16 + d.r * 14, ease: "outBack(1.6)" }, "+=500");
  }

  // ---- status
  function status() {
    const weekend = oracleOff(new Date());
    $(".state").textContent = paused ? "Paused."
      : source === "connecting" ? "Connecting to the exchange."
      : source === "recorded" ? "Recorded on 12 December 2026, because the live feed could not be reached from this network."
      : weekend ? "Live. It is the weekend, so the oracle is off and only order flow moves this price."
      : "Live from the exchange’s public feed.";
    root.dataset.state = paused ? "paused" : source;
  }
  const feed = new Feed(root.dataset.coin!, root.dataset.sample!, {
    book: update,
    trade: (t) => {
      const now = performance.now();
      if (!book || busy || now - lastWave < 900) return;
      lastWave = now;
      const c = Math.round((t.price - mid(book)) / step) || (t.side === "buy" ? 1 : -1);
      ripple(Math.max(-PER_SIDE, Math.min(PER_SIDE, c)), Math.min(1, 0.35 + Math.log10(1 + t.notional / 1000) / 3));
    },
    source: (s) => { source = s; status(); },
  });
  const sync = () => { if (seen && !paused && !document.hidden) feed.start(); else feed.stop(); status(); };

  // ---- controls
  root.querySelectorAll<HTMLInputElement>("input[type=radio]").forEach((i) => i.addEventListener("change", () => setOrder(i.value as Side, order.notional)));
  slider.addEventListener("input", () => setOrder(order.side, 10 ** Number(slider.value)));
  run.addEventListener("click", execute);
  pause.addEventListener("click", () => { paused = !paused; pause.textContent = paused ? "Resume" : "Pause"; sync(); });
  const point = (e: PointerEvent) => {
    if (!book || busy) return;
    const c = Math.floor((e.clientX - canvas.getBoundingClientRect().left) / pitch) - PER_SIDE;
    if (!c || Math.abs(c) > PER_SIDE) return;
    const total = cum[sideOf(c)][Math.abs(c) - 1];
    if (total) setOrder(sideOf(c), total);
  };
  canvas.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") point(e); });
  canvas.addEventListener("pointerdown", point);
  canvas.addEventListener("click", execute);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { rootMargin: "200px" }).observe(root);
  document.addEventListener("visibilitychange", sync);
  resize();
  status();
}
