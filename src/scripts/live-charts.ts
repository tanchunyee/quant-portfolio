// Draws each chart from its data when it scrolls into view, in the order the data happened.
// The finished chart is what the server sends. Everything here only plays towards it, so without JavaScript,
// with reduced motion, or on paper, the chart is simply complete.
interface Player { play(): void; finish(): void }

const OUT = "cubic-bezier(0.2, 0.7, 0.2, 1)", SPREAD = 850, EACH = 520; // milliseconds
const all = (root: Element, s: string) => [...root.querySelectorAll<HTMLElement>(s)];

/** Plays from the given style to the one the element already has. Holds the first frame until told to play. */
function from(el: Element, start: Keyframe, delay: number, duration = EACH, pseudoElement?: string): Animation {
  const a = el.animate([start, {}], { delay, duration, easing: OUT, fill: "backwards", pseudoElement });
  a.pause();
  return a;
}
const together = (list: Animation[]): Player => ({ play: () => list.forEach((a) => a.play()), finish: () => list.forEach((a) => a.finish()) });
const order = (k: number, n: number) => (n > 1 ? (k / (n - 1)) * SPREAD : 0);

// ---- columns grow from zero, and points leave zero with their error bars opening behind them
function bars(root: HTMLElement) {
  const zero = `${root.dataset.zero}%`, cols = all(root, ".col"), list: Animation[] = [];
  cols.forEach((col, k) => {
    const i = col.querySelector<HTMLElement>("i"), u = col.querySelector<HTMLElement>("u"), at = order(k, cols.length);
    if (i?.classList.contains("pt")) list.push(from(i, { top: zero, opacity: 0 }, at));
    else if (i) list.push(from(i, { top: zero, height: "0px", opacity: 0 }, at));
    if (u) list.push(from(u, { top: i!.style.top, height: "0px", opacity: 0 }, at + EACH * 0.7));
  });
  for (const el of all(root, ".ref, .stem, .reftext, .rule, .vline")) list.push(from(el, { opacity: 0 }, SPREAD + 200));
  return together(list);
}

// ---- lines run left to right behind a square that carries the current value
function path(root: HTMLElement): Player {
  const svg = root.querySelector("svg")!, plot = root.querySelector<HTMLElement>(".plot")!, trade = root.querySelector<HTMLElement>(".trade"), names = all(root, ".name, .level");
  const max = Number(root.dataset.max), min = Number(root.dataset.min), unit = root.dataset.unit!, prefix = root.dataset.prefix ?? "", digits = Number(root.dataset.digits ?? (max - min >= 50 ? 0 : 1)), time = 1500;
  const lines = [...svg.querySelectorAll("polyline")].map((p) => {
    const points = p.getAttribute("points")!.split(" ").map((s) => s.split(",").map(Number)), head = document.createElement("s"), value = document.createElement("span");
    head.className = p.classList.contains("other") ? "head o" : "head";
    head.append(value);
    plot.append(head);
    return { points, head, value };
  });
  const opens = trade ? parseFloat(trade.style.left) : 0;
  let began = 0, done = false;
  function show(x: number) {
    svg.style.clipPath = `inset(-1rem ${100 - x}% -1rem -0.5rem)`;
    for (const { points, head, value } of lines) {
      const at = (x / 100) * (points.length - 1), k = Math.min(points.length - 2, Math.floor(at)), y = points[k][1] + (points[k + 1][1] - points[k][1]) * (at - k);
      const v = max - (y / 100) * (max - min), text = Math.abs(v).toFixed(digits);
      head.style.left = `${x}%`; head.style.top = `${y}%`;
      value.textContent = `${v < 0 && Number(text) ? "−" : ""}${prefix}${text}${unit}`;
      head.classList.toggle("back", x > 70);
    }
    if (lines.length === 2) { // the value of the higher line goes above it, and the other below, so they never meet
      const [a, b] = lines.map((l) => parseFloat(l.head.style.top));
      lines[0].head.classList.toggle("low", a > b); lines[1].head.classList.toggle("low", a <= b);
    }
    if (trade) trade.style.opacity = String(Math.min(1, Math.max(0, (x - opens) / 4)));
  }
  function end() {
    done = true;
    show(100);
    svg.style.clipPath = "";
    if (trade) trade.style.opacity = "";
    names.forEach((n) => (n.style.opacity = ""));
    lines.forEach((l) => l.head.classList.add("done"));
  }
  function frame(now: number) {
    if (done) return;
    const t = Math.min(1, (now - began) / time);
    if (t === 1) { end(); return; }
    show((t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2) * 100);
    requestAnimationFrame(frame);
  }
  names.forEach((n) => { n.style.transition = "opacity 300ms"; n.style.opacity = "0"; });
  show(0);
  return { play: () => { began = performance.now(); requestAnimationFrame(frame); }, finish: end };
}

// ---- observations spread out from the zero line, then the averages are drawn through them
function scatter(root: HTMLElement) {
  const slices = all(root, "svg path"), marks = all(root, "b i"), line = root.querySelector("polyline")!;
  return together([
    ...slices.map((p, k) => from(p, { transform: "scaleY(0.01)", opacity: 0 }, order(k, slices.length), 700)),
    from(line, { clipPath: "inset(-10% 100% -10% 0)" }, SPREAD, 700),
    ...marks.map((m, k) => from(m, { transform: "scale(0)" }, SPREAD + (k / marks.length) * 600, 300)),
  ]);
}

const kinds: Record<string, (root: HTMLElement) => Player> = {
  bars, path, scatter,
  iv: (root) => together(all(root, ".row:not(.axis)").flatMap((row, k) => {
    const i = row.querySelector("i")!, u = row.querySelector("u")!, at = k * 160;
    return [from(i, { left: `${root.dataset.zero}%`, opacity: 0 }, at, 650), from(u, { left: i.style.left, width: "0%", opacity: 0 }, at + 450), from(row.querySelector(".v")!, { opacity: 0 }, at + 450)];
  })),
  rows: (root) => together(all(root, ".r").flatMap((r, k) => [from(r.querySelector("i")!, { width: "0px" }, k * 90, 700), from(r.querySelector("span")!, { opacity: 0 }, k * 90 + 250)])),
  range: (root) => {
    const cols = all(root, ".c");
    return together(cols.flatMap((c, k) => { const i = c.querySelector("i")!, u = c.querySelector("u")!, at = order(k, cols.length); return [from(i, { top: u.style.top, height: "0px", opacity: 0 }, at), from(u, { opacity: 0 }, at)]; }));
  },
  candles: (root) => {
    const cols = all(root, ".k");
    return together([
      from(root.querySelector("svg")!, { clipPath: "inset(-1rem 100% -1rem 0)" }, 0, SPREAD + EACH),
      ...cols.flatMap((c, k) => { const i = c.querySelector("i")!, u = c.querySelector("u")!, at = order(k, cols.length); return [from(i, { transform: "scaleY(0)", opacity: 0 }, at), from(u, { transform: "scaleY(0)", opacity: 0 }, at)]; }),
      ...all(root, ".trade, .name").map((e) => from(e, { opacity: 0 }, SPREAD + 200)),
    ]);
  },
  // time runs to the burst, stops while the selling goes down through the bids to my order, then runs on to the exit
  sweep: (root) => {
    const hit = Number(root.dataset.hit), before = 1000, burst = 900, after = 1500, total = before + burst + after;
    const clip = (right: number) => `inset(-1rem ${right}% -1rem 0)`, svg = root.querySelector("svg")!;
    const time = svg.animate([{ clipPath: clip(100) }, { clipPath: clip(100 - hit), offset: before / total }, { clipPath: clip(100 - hit), offset: (before + burst) / total }, { clipPath: clip(0) }], { duration: total, fill: "backwards" });
    time.pause();
    const reach = (e: HTMLElement) => { const x = Number(e.dataset.x); return x < hit ? (x / hit) * before : before + burst + ((x - hit) / (100 - hit)) * after; };
    return together([
      time,
      ...all(root, "[data-x]").map((e) => from(e, { opacity: 0 }, reach(e), 150)),
      ...all(root, ".burst").map((e) => from(e, { opacity: 0 }, before, 250)),
      from(root.querySelector(".hit")!, { clipPath: "inset(-1rem -1rem calc(100% + 1rem) -1rem)" }, before, burst * 0.75),
      ...all(root, ".buy, .buytext").map((e) => from(e, { opacity: 0 }, before + burst * 0.5, 250)),
      ...all(root, ".stem:not(.burst), .selltext, .name").map((e) => from(e, { opacity: 0 }, total - 400, 400)),
    ]);
  },
  orders: (root) => {
    const vials = all(root, ".vial");
    return together(vials.flatMap((v, k) => {
      const i = v.querySelector("i")!, at = order(k, vials.length);
      return [from(i, { opacity: 0 }, at, 300), ...(v.classList.contains("filled") ? [from(i, { transform: "scaleY(0)" }, at + 400, 600, "::after")] : [])];
    }));
  },
};

export function mount() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const waiting = new Map<Element, Player>();
  const watch = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { waiting.get(e.target)?.play(); watch.unobserve(e.target); }
  }, { threshold: 0.35 });
  for (const [kind, make] of Object.entries(kinds)) for (const root of document.querySelectorAll<HTMLElement>(`main .${kind}[role=img]`)) { waiting.set(root, make(root)); watch.observe(root); }
  addEventListener("beforeprint", () => { watch.disconnect(); waiting.forEach((p) => p.finish()); });
}
