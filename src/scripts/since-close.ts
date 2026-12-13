// Twenty lines that leave one point at the last close. They are drawn once, and then only their ends move.
import { animate, stagger } from "animejs";
import { clock, duration, midnights, session, weekday, type Session } from "./market-clock";
import { load, stream, NAMES, type Point, type Series } from "./prices";

const NAMED = 3; // how many of the highest and lowest are labelled
interface Line extends Series { end: number; to: number }
interface Recording { since: number; until: number; series: [ticker: string, points: Point[]][] }

const pct = (v: number, digits = 2) => `${v > 0.004 ? "+" : v < -0.004 ? "−" : ""}${Math.abs(v).toFixed(Math.abs(v) < 9.95 ? digits : 1)}%`;

export function mount(root: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const canvas = $<HTMLCanvasElement>("canvas"), pen = canvas.getContext("2d")!, axis = $(".axis"), labels = [...root.querySelectorAll<HTMLElement>(".label")];
  const css = getComputedStyle(document.documentElement), ink = (k: string) => css.getPropertyValue(`--${k}`).trim();
  const colour = { line: ink("obs"), rule: ink("rule"), zero: ink("text-2"), text: ink("text-2"), strong: ink("text") };
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  let when: Session = session(Date.now()), lines: Line[] = [], until = Date.now(), recorded = false, drawn = false, queued = false;
  let width = 0, height = 0, pad = { left: 0, right: 0, top: 14, bottom: 30 }, loading = false, seen = false, stop: (() => void) | undefined;
  let named: Line[] = [], hover: Line | undefined;
  const view = { low: -1, high: 1, shown: 0 }; // eased by anime.js

  // ---- scales
  const x = (t: number) => pad.left + ((t - when.since) / Math.max(1, until - when.since)) * (width - pad.left - pad.right);
  const y = (v: number) => pad.top + ((view.high - v) / (view.high - view.low)) * (height - pad.top - pad.bottom);
  function range() {
    const all = lines.flatMap((l) => [l.to, ...l.points.map((p) => p[1])]), low = Math.min(0, ...all), high = Math.max(0, ...all), room = (high - low) * 0.06 || 0.5;
    return { low: low - room, high: high + room };
  }

  // ---- drawing
  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; paint(); });
  }
  function paint() {
    const ratio = canvas.width / width;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, height);
    if (!lines.length) return;
    const right = width - pad.right, span = view.high - view.low;
    const step = [0.1, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 50].find((s) => span / s <= 6) ?? 100;
    pen.font = getComputedStyle(axis).font; pen.textBaseline = "middle"; pen.textAlign = "right"; pen.lineWidth = 1;
    for (let v = Math.ceil(view.low / step) * step; v <= view.high; v += step) {
      const zero = Math.abs(v) < step / 2, at = Math.round(y(v)) + 0.5;
      pen.strokeStyle = zero ? colour.zero : colour.rule; pen.fillStyle = colour.text;
      pen.beginPath(); pen.moveTo(pad.left, at); pen.lineTo(right, at); pen.stroke();
      pen.fillText(zero ? "0%" : `${v > 0 ? "+" : "−"}${+Math.abs(v).toFixed(2)}%`, pad.left - 10, at);
    }
    const time = when.since + (until - when.since) * view.shown;
    const strong = new Set(hover ? [hover] : named);
    for (const l of [...lines].sort((a, b) => Number(strong.has(a)) - Number(strong.has(b)))) {
      const top = strong.has(l);
      pen.globalAlpha = top ? 1 : hover ? 0.16 : 0.34;
      pen.strokeStyle = pen.fillStyle = colour.line; pen.lineWidth = top ? 2 : 1.25; pen.lineJoin = "round";
      pen.beginPath();
      let last: Point = l.points[0], end: Point | undefined;
      for (const p of [...l.points, [until, l.end] as Point]) {
        if (p[0] > time) { end = [time, last[1] + (p[1] - last[1]) * ((time - last[0]) / (p[0] - last[0] || 1))]; pen.lineTo(x(end[0]), y(end[1])); break; }
        pen.lineTo(x(p[0]), y(p[1]));
        last = p;
      }
      pen.stroke();
      const [tx, ty] = end ?? last, size = top ? 8 : 5;
      pen.fillRect(x(tx) - size / 2, y(ty) - size / 2, size, size);
    }
    pen.globalAlpha = 1;
    if (drawn) place();
  }
  /** Labels sit beside the ends of their lines and are pushed apart until none overlap. */
  function place() {
    const gap = labels[0].offsetHeight + 2, spots = named.map((l) => y(l.end));
    const top = pad.top, bottom = height - pad.bottom + 10;
    for (let round = 0; round < 40; round++) for (let k = 1; k < spots.length; k++) {
      const push = (gap - (spots[k] - spots[k - 1])) / 2;
      if (push > 0) { spots[k - 1] -= push; spots[k] += push; }
    }
    const shift = Math.max(0, top - spots[0]) - Math.max(0, spots.at(-1)! - bottom);
    if (shift > 0) for (let k = 0, at = top; k < spots.length; k++, at += gap) spots[k] = Math.max(spots[k], at);
    if (shift < 0) for (let k = spots.length - 1, at = bottom; k >= 0; k--, at -= gap) spots[k] = Math.min(spots[k], at);
    const right = width - pad.right;
    pen.strokeStyle = colour.zero; pen.lineWidth = 1;
    named.forEach((l, k) => {
      labels[k].style.top = `${spots[k]}px`;
      if (Math.abs(spots[k] - y(l.end)) < 3) return;
      pen.beginPath(); pen.moveTo(right + 6, y(l.end)); pen.lineTo(right + 14, spots[k]); pen.stroke();
    });
  }
  function rank() {
    const order = [...lines].sort((a, b) => b.to - a.to);
    named = [...order.slice(0, NAMED), ...order.slice(-NAMED)];
    named.forEach((l, k) => { labels[k].firstElementChild!.textContent = NAMES[l.ticker]; labels[k].lastElementChild!.textContent = pct(l.to, width < 500 ? 1 : 2); });
  }

  // ---- words
  function words() {
    const day = weekday(when.since);
    $("h2").textContent = recorded ? "US stocks over the weekend of 5 December 2026" : when.open ? "US stocks since Wall Street’s last close" : `US stocks since Wall Street closed on ${day}`;
    $(".state").textContent = recorded ? "This is a recording, because live prices could not be loaded on your network."
      : when.open ? `Live prices. Wall Street is open for another ${duration(when.next - Date.now())}, and the lines start at ${day}’s close.`
      : `Live prices. Wall Street reopens in ${duration(when.next - Date.now())}, and until then these perpetuals keep trading on Hyperliquid.`;
    const marks: [number, string, string][] = [[when.since, `${weekday(when.since, "short")} ${clock(when.since)} ET`, "first"], [until, recorded ? `${weekday(until, "short")} ${clock(until)} ET` : "Now", "last"]];
    const full = until - when.since;
    for (const t of midnights(when.since, until)) if (x(t) - x(when.since) > 110 && x(until) - x(t) > (recorded ? 135 : 70) && full > 0) marks.push([t, weekday(t, width < 500 ? "short" : "long"), ""]);
    axis.replaceChildren(...marks.map(([t, text, kind]) => { const s = document.createElement("span"); s.textContent = text; s.className = kind; s.style.left = `${x(t)}px`; return s; }));
  }
  function describe() {
    canvas.setAttribute("aria-label", `Line chart of ${lines.length} US stocks since the close. Highest: ${named.slice(0, NAMED).map((l) => `${NAMES[l.ticker]} ${pct(l.to)}`).join(", ")}. Lowest: ${named.slice(-NAMED).map((l) => `${NAMES[l.ticker]} ${pct(l.to)}`).join(", ")}.`);
  }

  // ---- data
  function show(series: Series[]) {
    lines = series.map((s) => { const last = s.points.at(-1)![1]; return { ...s, end: last, to: last }; });
    Object.assign(view, range());
    rank(); words(); describe();
    const reveal = () => { drawn = true; draw(); animate(labels, { opacity: [0, 1], x: [-8, 0], duration: 420, delay: stagger(50), ease: "out(3)" }); };
    if (still.matches) { view.shown = 1; drawn = true; labels.forEach((l) => (l.style.opacity = "1")); draw(); return; }
    drawn = false; view.shown = 0;
    labels.forEach((l) => (l.style.opacity = "0"));
    animate(view, { shown: 1, duration: 2800, ease: "inOut(2)", onUpdate: draw, onComplete: reveal });
  }
  async function begin() {
    if (loading) return;
    loading = true;
    when = session(Date.now()); until = Date.now();
    const give = new AbortController(), timer = setTimeout(() => give.abort(), 9000);
    try {
      const series = await load(when.since, give.signal);
      recorded = false;
      show(series);
    } catch {
      const r: Recording = await (await fetch(root.dataset.sample!)).json();
      recorded = true;
      when = { open: false, since: r.since, next: r.until }; until = r.until;
      show(r.series.map(([ticker, points]) => ({ ticker, base: 0, points })));
    } finally { clearTimeout(timer); }
    sync();
  }
  function price(ticker: string, value: number) {
    const l = lines.find((s) => s.ticker === ticker);
    if (!l) return;
    const to = (value / l.base - 1) * 100;
    if (Math.abs(to - l.to) < 0.001) return;
    l.to = to;
    if (still.matches) l.end = to; else animate(l, { end: to, duration: 600, ease: "out(3)", onUpdate: draw });
  }
  /** Once a second: move "now", rename the labels, and start again when the market opens or closes. */
  function tick() {
    if (!lines.length || recorded || !stop) return;
    const now = Date.now();
    if (now >= when.next) { stop(); stop = undefined; loading = false; begin(); return; }
    if (now - until > 60_000) { lines.forEach((l) => l.points.push([until, l.to])); }
    until = now;
    if (!drawn) return;
    const r = range();
    if (r.low < view.low || r.high > view.high) animate(view, { low: Math.min(r.low, view.low), high: Math.max(r.high, view.high), duration: 600, onUpdate: draw });
    rank(); words(); draw();
  }
  function sync() {
    const on = seen && !document.hidden;
    if (on && !loading) { begin(); return; }
    if (on && !stop && !recorded && drawn && Date.now() - until > 10 * 60_000) { loading = false; begin(); return; } // back after a long break
    if (on && lines.length && !recorded && !stop) stop = stream(lines.map((l) => l.ticker), price);
    if (!on && stop) { stop(); stop = undefined; }
  }

  function resize() {
    if (!canvas.clientWidth) return;
    width = canvas.clientWidth; height = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    pad.left = width < 500 ? 40 : 52; pad.right = width < 500 ? 104 : 158;
    labels.forEach((l) => (l.style.left = `${width - pad.right + 18}px`));
    if (lines.length) words();
    paint();
  }
  canvas.addEventListener("pointermove", (e) => {
    const b = canvas.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, t = when.since + ((px - pad.left) / (width - pad.left - pad.right)) * (until - when.since);
    let best: Line | undefined, gap = 16;
    if (drawn && t >= when.since && t <= until + (until - when.since) * 0.02) for (const l of lines) {
      const p = l.points.findLast((q) => q[0] <= t) ?? l.points[0], d = Math.abs(y(p[1]) - py);
      if (d < gap) { gap = d; best = l; }
    }
    if (best) canvas.dataset.tip = `${NAMES[best.ticker]}\n${pct(best.to)} since the close`; else delete canvas.dataset.tip;
    if (best !== hover) { hover = best; draw(); }
  });
  canvas.addEventListener("pointerleave", () => { hover = undefined; delete canvas.dataset.tip; draw(); });
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }).observe(root);
  document.addEventListener("visibilitychange", sync);
  setInterval(tick, 1000);
  resize();
}
