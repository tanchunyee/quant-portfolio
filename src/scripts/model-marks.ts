// Four price lines, one for each model. Each line gathers into that model's mark, and a slow wave of light then crosses them.
interface Dot { x: number; y: number; fromX: number; fromY: number; size: number; colour: string; wait: number; bend: number }

const DRAW = 600, HOLD = 80, FLY = 800, SPREAD = 420; // milliseconds
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const unit = (v: number) => Math.min(1, Math.max(0, v));

/** A repeatable random walk, pinned to zero at both ends. */
function walk(seed: number, length: number) {
  let s = seed, v = 0;
  const next = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const raw = Array.from({ length }, () => (v += next()));
  const level = raw.map((r, k) => r - raw[0] - (raw[length - 1] - raw[0]) * (k / (length - 1)));
  const top = Math.max(...level.map(Math.abs));
  return level.map((r) => r / top);
}

/** Reads a mark as a grid: how much of each cell it covers, and in what colour. */
function cells(img: HTMLImageElement, count: number) {
  const fine = 4, side = count * fine, c = document.createElement("canvas");
  c.width = c.height = side;
  const pen = c.getContext("2d", { willReadFrequently: true })!;
  pen.drawImage(img, 0, 0, side, side);
  const px = pen.getImageData(0, 0, side, side).data, out: { col: number; row: number; cover: number; colour: string }[] = [];
  for (let row = 0; row < count; row++) for (let col = 0; col < count; col++) {
    let a = 0, r = 0, g = 0, b = 0;
    for (let j = 0; j < fine; j++) for (let i = 0; i < fine; i++) {
      const k = ((row * fine + j) * side + col * fine + i) * 4, w = px[k + 3];
      a += w; r += px[k] * w; g += px[k + 1] * w; b += px[k + 2] * w;
    }
    const cover = a / (255 * fine * fine);
    if (cover > 0.12) out.push({ col, row, cover, colour: `rgb(${Math.round(r / a)} ${Math.round(g / a)} ${Math.round(b / a)})` });
  }
  return out;
}

export async function mount(root: HTMLElement) {
  const canvas = root.querySelector("canvas")!, pen = canvas.getContext("2d")!, list = root.querySelector("ul")!, images = [...root.querySelectorAll("img")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  try { await Promise.all(images.map((i) => i.decode())); } catch { return; } // the plain marks stay in place

  let dots: Dot[] = [], width = 0, height = 0, began = 0, frame = 0, seen = false;

  function layout() {
    const box = root.getBoundingClientRect();
    width = box.width; height = list.offsetHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    dots = images.flatMap((img, n) => {
      const b = img.getBoundingClientRect(), count = Math.round(Math.max(b.width / 3.5, Math.min(34, b.width / 2))), step = b.width / count, left = b.left - box.left, top = b.top - box.top;
      const found = cells(img, count).sort((p, q) => p.col - q.col || p.row - q.row), path = walk(4001 + n * 977, 90);
      return found.map((c, k): Dot => {
        const along = k / (found.length - 1), at = along * (path.length - 1), i = Math.floor(at), level = path[i] + ((path[i + 1] ?? path[i]) - path[i]) * (at - i);
        return {
          x: left + (c.col + 0.5) * step, y: top + (c.row + 0.5) * step, size: step * 0.86 * Math.sqrt(c.cover), colour: c.colour,
          fromX: along * width, fromY: top + b.height / 2 + level * b.height * 0.6, wait: along, bend: Math.sin(k * 12.9898) * b.height * 0.22,
        };
      });
    });
    paint(performance.now());
  }

  function paint(now: number) {
    const t = still.matches ? Infinity : began ? now - began : -1;
    pen.clearRect(0, 0, width, height);
    if (t < 0) return;
    const pen1 = unit(t / DRAW), settled = unit((t - DRAW - HOLD - SPREAD - FLY) / 800);
    let colour = "";
    for (const d of dots) {
      if (d.wait > pen1) continue;
      const p = ease(unit((t - DRAW - HOLD - d.wait * SPREAD) / FLY)), arc = Math.sin(p * Math.PI) * d.bend;
      const x = d.fromX + (d.x - d.fromX) * p, y = d.fromY + (d.y - d.fromY) * p + arc;
      // the wave runs left to right and slightly downwards, with a long dark gap between crests
      const crest = still.matches ? 1 : Math.max(0, Math.sin((d.x + d.y * 0.6) / 150 - now / 1100)) ** 3;
      const light = still.matches ? 1 : 1 - settled * 0.2 * (1 - crest);
      const size = (1.8 + (d.size - 1.8) * p) * (1 + settled * 0.16 * crest * Number(!still.matches));
      if (d.colour !== colour) pen.fillStyle = colour = d.colour;
      pen.globalAlpha = light;
      pen.fillRect(x - size / 2, y - size / 2, size, size);
    }
    pen.globalAlpha = 1;
  }
  function loop(now: number) { paint(now); frame = requestAnimationFrame(loop); }
  function sync() {
    cancelAnimationFrame(frame);
    if (still.matches) { paint(0); return; }
    if (!seen || document.hidden) return;
    began ||= performance.now();
    frame = requestAnimationFrame(loop);
  }

  root.classList.add("drawn");
  new ResizeObserver(layout).observe(list);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: 0.35 }).observe(list);
  document.addEventListener("visibilitychange", sync);
  still.addEventListener("change", sync);
}
