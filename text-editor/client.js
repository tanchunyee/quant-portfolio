// The editor that runs in the page: click a piece of text, type, press Enter.
import { byPlace, byText, values } from "./match.js";

const KEY = "text-editor";
const memory = { on: true, ...JSON.parse(sessionStorage.getItem(KEY) ?? "{}") };
const remember = (more) => sessionStorage.setItem(KEY, JSON.stringify(Object.assign(memory, more)));
const post = async (path, body = {}) => {
  const r = await fetch(`/__text-editor/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!r) throw new Error("The local site is not running. Start it again with npm run edit.");
  const data = await r.json();
  if (!r.ok) throw new Error(data.error);
  return data;
};

let { units, page, undo } = await (await fetch(`/__text-editor/units?page=${encodeURIComponent(location.pathname)}`)).json();
const order = [...document.querySelectorAll("main *, footer *, .side *")].filter((e) => !e.closest(".axis")); // a text edit never changes this, so it finds an element again after a reload
let active = null, hovered = null, busy = false;

// ---- the strip along the bottom
const bar = document.createElement("div");
bar.id = "text-editor";
const ui = bar.attachShadow({ mode: "open" });
ui.innerHTML = `<style>
  :host { position: fixed; inset: auto 0 0; z-index: 30; color: var(--ground); font: 500 0.9375rem/1.4 var(--figure); }
  .strip { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.5rem 1.5rem; align-items: center; background: var(--text); padding: 0.6rem var(--gutter); }
  :host(.off) { inset: auto 0 0 auto; }
  :host(.off) .strip { display: block; padding: 0; }
  :host(.off) p { display: none; }
  p { margin: 0; text-wrap: pretty; }
  .bad { font-weight: 700; color: #9c1c1c; }
  .keys { display: flex; gap: 0.5rem; }
  button { font: inherit; color: inherit; background: none; border: 1px solid currentColor; padding: 0.4rem 0.8rem; cursor: pointer; }
  button:hover { text-decoration: underline; text-underline-offset: 0.2em; }
  button.main { background: var(--ground); color: var(--text); border-color: var(--ground); }
  button:focus-visible, [contenteditable]:focus-visible { outline: 2px solid var(--line); outline-offset: 2px; }
  button[hidden], .hint[hidden] { display: none; }
  .hint { grid-column: 1 / -1; grid-row: 1; display: grid; grid-template-columns: max-content minmax(0, 46rem); justify-content: start; gap: 1rem; align-items: baseline; }
  .hint div { border: 1px solid var(--line); padding: 0.4rem 0.6rem; white-space: pre-wrap; }
  .hint [data-i] { background: #d9dbe6; padding: 0 0.25em; cursor: not-allowed; }
  @media (max-width: 40rem) { .strip { grid-template-columns: minmax(0, 1fr); } .hint { grid-template-columns: minmax(0, 1fr); gap: 0.3rem; } }
</style>
<div class="strip">
  <div class="hint" hidden><span id="hint">Hover text</span><div role="textbox" aria-multiline="true" aria-labelledby="hint"></div></div>
  <p role="status"></p>
  <div class="keys"><button data-do="undo">Undo last save</button><button data-do="toggle"></button><button data-do="cancel">Cancel</button><button data-do="save" class="main">Save</button></div>
</div>`;
document.body.append(bar);
const css = document.createElement("style");
css.textContent = `
  astro-dev-toolbar { display: none !important; }
  html.te-on body { padding-bottom: 4.5rem; }
  html.te-on [data-te-hover] { outline: 1px dashed var(--text-2); outline-offset: 0.25rem; cursor: text; }
  html.te-on [data-te-hover] * { cursor: text; }
  [data-te-edit] { outline: 2px solid var(--text) !important; outline-offset: 0.3rem; white-space: pre-wrap !important; cursor: text; }
  [data-te-edit] [data-i][contenteditable="false"] { background: var(--rule); box-shadow: 0 0 0 0.12em var(--rule); cursor: not-allowed; }
`;
document.head.append(css);
const $ = (s) => ui.querySelector(s);
const say = (text, bad = false) => { $("p").textContent = text; $("p").classList.toggle("bad", bad); };
const name = (file) => file.split("/").at(-1);

const IDLE = "Click any text to change it. In the menu, hold Option and click.";
function draw(message, bad) {
  document.documentElement.classList.toggle("te-on", memory.on);
  bar.classList.toggle("off", !memory.on);
  $('[data-do="toggle"]').textContent = memory.on ? "Stop editing" : "Edit text";
  $('[data-do="toggle"]').hidden = Boolean(active);
  $('[data-do="undo"]').hidden = !memory.on || Boolean(active) || !undo;
  for (const b of ["save", "cancel"]) $(`[data-do="${b}"]`).hidden = !active;
  $(".hint").hidden = !active?.tip;
  say(message ?? IDLE, bad);
}

// ---- from an element on the page to its source
const studyOf = (el) => (el.closest("a[href^='/studies/']") ?? (el.closest("main .text") ? null : el.closest("li")?.querySelector("a[href^='/studies/']")))?.getAttribute("href").split("/")[2].split("#")[0]
  ?? (page?.startsWith("src/pages/studies/") ? name(page).replace(".astro", "") : undefined);
const places = window.__textEditorPlaces; // filled while the page was parsed, see plugin.mjs
const fileOf = (el) => { for (; el; el = el.parentElement) if (places.has(el)) return places.get(el).file; };
const origin = (el) => ({ file: fileOf(el), slug: studyOf(el), page, menu: Boolean(el.closest(".side")) });

function trace(target) {
  let el = target instanceof Element ? target : target.parentElement;
  const chain = [];
  for (; el && el !== document.body && el.id !== "main" && !el.matches("svg, svg *"); el = el.parentElement) chain.push(el);
  for (const e of chain) {
    const unit = places.has(e) && byPlace(units, { ...places.get(e), tag: e.localName, text: e.textContent });
    if (unit) return { el: e, unit, text: e.textContent, also: 0 };
  }
  for (const e of chain) {
    const all = e.textContent;
    if (!all.trim() || all.length > 2000) continue;
    for (const text of new Set([all, all.replace(/^\s*\d+\.\s+/, "")])) { // "3. Name" is a number from the code and a name
      const hits = byText(units, { text, ...origin(e) });
      if (hits.length) return { el: e, unit: hits[0], text, also: hits.length - 1 };
    }
  }
  return null;
}
function traceTip(target) {
  const el = target.closest?.("[data-tip]");
  if (!el) return null;
  const unit = byText(units, { text: el.dataset.tip, ...origin(el) })[0];
  return unit ? { el, unit } : null;
}

// ---- turning source into something to type in, and back
function fill(host, unit, text, like = null) {
  const shown = values(unit, text) ?? [];
  const twins = like ? [...like.querySelectorAll("*")] : [];
  let code = 0, nth = 0;
  const build = (nodes, into) => nodes.forEach((n) => {
    if (n.t === "text") { into.append(n.v); return; }
    if (n.t === "code") {
      const chip = document.createElement("span");
      chip.dataset.i = n.i;
      chip.contentEditable = "false";
      chip.textContent = shown[code++]?.trim() || "…";
      chip.title = "Filled in by the code, so it can’t be typed over";
      into.append(chip);
      return;
    }
    const twin = twins[nth++];
    const el = twin ? twin.cloneNode(false) : document.createElement(/^[a-z]/.test(n.tag) ? n.tag : "span");
    el.dataset.i = n.i;
    el.removeAttribute("data-tip");
    build(n.nodes, el);
    into.append(el);
  });
  const box = document.createDocumentFragment();
  build(unit.nodes, box);
  host.replaceChildren(box);
}
function collect(node) {
  const out = [];
  const put = (s) => (typeof out.at(-1) === "string" ? (out[out.length - 1] += s) : out.push(s));
  for (const c of node.childNodes) {
    if (c.nodeType === Node.TEXT_NODE) put(c.data);
    else if (c.nodeName === "BR") put("\n");
    else if (c.dataset?.i !== undefined) out.push(c.contentEditable === "false" ? { i: +c.dataset.i } : { i: +c.dataset.i, parts: collect(c) });
    else collect(c).forEach((p) => (typeof p === "string" ? put(p) : out.push(p)));
  }
  return out;
}
const editable = (el) => { el.contentEditable = "plaintext-only"; el.spellcheck = true; };
const dirty = (f) => f && JSON.stringify(collect(f.host)) !== f.start;

function begin(main, tip, point) {
  hover(null);
  active = {};
  if (main) {
    const { el, unit, text } = main;
    let host = el;
    // the live chart rewrites its own heading, so type in a copy of it
    if (el.closest("#since-close")) { host = el.cloneNode(true); el.after(host); el.style.display = "none"; }
    active.main = { host, el, unit, old: [...el.childNodes] };
    fill(host, unit, text, el);
    host.dataset.teEdit = "";
    editable(host);
    active.main.start = JSON.stringify(collect(host));
  }
  if (tip) {
    const host = $(".hint div");
    fill(host, tip.unit, tip.el.dataset.tip);
    editable(host);
    active.tip = { host, unit: tip.unit, start: JSON.stringify(collect(host)) };
  }
  const host = (active.main ?? active.tip).host;
  const unit = (active.main ?? active.tip).unit;
  const locked = active.main?.host.querySelector('[contenteditable="false"]') || active.tip?.host.querySelector('[contenteditable="false"]');
  const also = main?.also ? ` The same words are in ${main.also} other ${main.also > 1 ? "places" : "place"} in the code, which will not change.` : "";
  draw(`Saves to ${name(unit.file)}.${locked ? " Shaded parts are filled in by the code and stay as they are." : ""}${also}`);
  host.focus({ preventScroll: true });
  const at = point && active.main && document.caretPositionFromPoint?.(point.x, point.y);
  const range = document.createRange();
  if (at && host.contains(at.offsetNode)) range.setStart(at.offsetNode, at.offset);
  else { range.selectNodeContents(host); range.collapse(false); }
  getSelection().removeAllRanges();
  getSelection().addRange(range);
}
function end() {
  const m = active?.main;
  if (m) {
    if (m.host !== m.el) { m.host.remove(); m.el.style.display = ""; }
    else { m.el.replaceChildren(...m.old); m.el.removeAttribute("contenteditable"); m.el.removeAttribute("spellcheck"); delete m.el.dataset.teEdit; }
  }
  active = null;
}

/** After a save the page reloads with the new text. `next` is the element to open then. */
function reload(message, next) {
  remember({ message, next, y: scrollY });
  setTimeout(() => location.reload(), 1500); // the dev server normally gets there first
}
async function save(next) {
  if (busy || !active) return;
  const fields = [active.main, active.tip].filter(dirty);
  if (!fields.length) { end(); draw(); return next && open(next.target, next); }
  busy = true;
  say("Saving.");
  try {
    const files = new Set();
    let menu = false;
    for (const f of fields) {
      // saving one field can move the other one in the same file, so look it up again
      if (files.size) ({ units } = await (await fetch(`/__text-editor/units?page=${encodeURIComponent(location.pathname)}`)).json());
      const unit = files.size ? units.find((u) => u.file === f.unit.file && u.raw === f.unit.raw && u.kind === f.unit.kind) : f.unit;
      if (!unit) throw new Error("The file has changed since this page loaded. Reload the page and try again.");
      const done = await post("save", { edits: [{ id: unit.id, raw: unit.raw, parts: collect(f.host) }] });
      files.add(name(done.file));
      menu ||= done.menu;
      f.start = JSON.stringify(collect(f.host));
    }
    reload(`Saved to ${[...files].join(" and ")}${menu ? ", and changed in the menu too" : ""}.`, next && order.indexOf(next.target));
  } catch (e) {
    busy = false;
    say(e.message, true);
  }
}
async function undoLast() {
  if (busy) return;
  busy = true;
  try { const done = await post("undo"); reload(`Undid the last change to ${name(done.file)}.`); }
  catch (e) { busy = false; draw(e.message, true); }
}
function open(target, point) {
  const main = trace(target), tip = traceTip(target);
  if (main || tip) begin(main, tip, point);
  return Boolean(main || tip);
}

// ---- events
const works = (el) => el.closest(".side a:not([aria-current='page']), summary, button"); // things a click should still operate
const inside = (e) => e.composedPath().includes(bar);
function hover(el) {
  if (hovered === el) return;
  hovered?.removeAttribute("data-te-hover");
  hovered = el;
  el?.setAttribute("data-te-hover", "");
}
document.addEventListener("pointermove", (e) => {
  if (!memory.on || busy || inside(e) || active?.main?.host.contains(e.target)) return hover(null);
  if (hovered === e.target) return;
  hover(works(e.target) && !e.altKey ? null : trace(e.target)?.el ?? null);
});
document.addEventListener("click", (e) => {
  if (!memory.on || inside(e) || e.metaKey || e.ctrlKey) return;
  if (busy) { e.preventDefault(); return; }
  if (active?.main?.host.contains(e.target)) { e.preventDefault(); return; }
  if (works(e.target) && !e.altKey) { if (active && (dirty(active.main) || dirty(active.tip))) { e.preventDefault(); e.stopPropagation(); save(); } return; }
  const next = { target: e.target, x: e.clientX, y: e.clientY };
  if (active) { e.preventDefault(); e.stopPropagation(); save(next); return; }
  if (open(e.target, next)) { e.preventDefault(); e.stopPropagation(); }
  else if (!e.target.closest("a") && e.target.closest("main *")?.textContent.trim() && e.target.children.length === 0) draw("That comes from the research data or is worked out by the code, so it can’t be changed here.");
}, true);
document.addEventListener("keydown", (e) => {
  if (!active || e.isComposing) return;
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (!busy) { end(); draw(); } }
  else if (e.key === "Enter" && !e.composedPath()[0].closest?.("button")) {
    if (e.shiftKey && inside(e)) return; // hover text can have more than one line
    e.preventDefault();
    e.stopPropagation();
    save();
  } else if (e.key === " " && active.main?.host.matches("button, summary, button *, summary *")) e.stopPropagation();
}, true);
ui.addEventListener("click", (e) => {
  const what = e.target.closest("button")?.dataset.do;
  if (what === "save") save();
  if (what === "cancel") { end(); draw(); }
  if (what === "undo") undoLast();
  if (what === "toggle") { hover(null); remember({ on: !memory.on }); draw(); }
});
addEventListener("beforeunload", (e) => { if (!busy && active && (dirty(active.main) || dirty(active.tip))) e.preventDefault(); });

// ---- pick up where the last save left off
const { message, next, y } = memory;
remember({ message: undefined, next: undefined, y: undefined });
draw(message);
if (y !== undefined) scrollTo({ top: y, behavior: "instant" });
if (order[next]) open(order[next]);
window.__textEditor = { trace, traceTip, fileOf }; // used to test how much of the site can be edited
