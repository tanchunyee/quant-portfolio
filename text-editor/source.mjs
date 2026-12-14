// Finds every piece of copy in the source files and writes an edited piece back.
//
// A "unit" is one editable piece: the contents of an element that has text in it, or one string in the code.
// It is a list of nodes: text, code (an expression, which the editor shows but never changes) and elements.
import { parse } from "@astrojs/compiler-rs";

const entities = { nbsp: " ", ensp: " ", emsp: " ", thinsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s) => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, h, n) => (d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : entities[n] ?? m));
const squeeze = (s) => s.replace(/[ \t\r\n]+/g, " ");
const unseen = new Set(["id", "class", "class:list", "href", "src", "slug", "style", "k", "name", "type", "set:html"]);
const skipped = new Set(["style", "script", "head"]);
const isElement = (n) => n.type === "JSXElement" || n.type === "JSXFragment";
const tagOf = (n) => n.openingElement?.name?.name ?? "";
const attribute = (n, name) => n.openingElement?.attributes.find((a) => a.name?.name === name)?.value;

async function read(text, isAstro) {
  const pad = isAstro ? "" : "---\n"; // a .ts file is parsed as if it were the top of an .astro file
  const { ast, diagnostics } = await parse(isAstro ? text : `${pad}${text}\n---\n`);
  const bad = diagnostics.find((d) => d.severity === 1 || d.severity === "error" || d.severity === undefined);
  if (bad) throw new Error(bad.text ?? bad.message ?? "The file could not be parsed.");
  return { ast, shift: pad.length };
}

export async function units(file, text) {
  const { ast, shift } = await read(text, file.endsWith(".astro"));
  const at = (p) => p - shift;
  const cut = (a, b) => text.slice(at(a), at(b));
  const lines = [0];
  for (let k = text.indexOf("\n"); k >= 0; k = text.indexOf("\n", k + 1)) lines.push(k + 1);
  const place = (p) => { const l = lines.findLastIndex((s) => s <= p); return `${l + 1}:${p - lines[l] + 1}`; };
  const found = [];

  const add = (kind, start, end, nodes, more) => {
    // whitespace around the text belongs to the code, so the editor never sees it
    const first = nodes[0], last = nodes.at(-1);
    if (first?.t === "text") { first.v = first.v.replace(/^[ \t\r\n]+/, ""); first.raw = first.raw.replace(/^[ \t\r\n]+/, ""); }
    if (last?.t === "text") { last.v = last.v.replace(/[ \t\r\n]+$/, ""); last.raw = last.raw.replace(/[ \t\r\n]+$/, ""); }
    let i = 0;
    const number = (list) => list.forEach((n) => { if (n.t !== "text") n.i = i++; if (n.nodes) number(n.nodes); });
    number(nodes);
    found.push({ id: `${file}:${at(start)}:${at(end)}`, file, kind, start: at(start), end: at(end), raw: cut(start, end), nodes, ...more });
  };

  const contents = (n) => n.children.flatMap((c) => {
    if (c.type === "JSXText") return [{ t: "text", v: squeeze(decode(cut(c.start, c.end))), raw: cut(c.start, c.end) }];
    if (isElement(c) && c.closingElement) return [{ t: "el", tag: tagOf(c), open: cut(c.start, c.openingElement.end), close: cut(c.closingElement.start, c.end), nodes: contents(c) }];
    return [{ t: "code", src: cut(c.start, c.end) }];
  });

  const visit = (n, ctx) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) { n.forEach((x) => visit(x, ctx)); return; }
    if (typeof n.type !== "string") return;
    if (n.type === "ImportDeclaration" || n.type.startsWith("TS") && !/^TS(As|Satisfies|NonNull)/.test(n.type)) return;

    if (isElement(n)) {
      const tag = tagOf(n);
      if (skipped.has(tag)) return;
      const id = tag === "section" ? attribute(n, "id")?.value : undefined;
      if (id) ctx = { ...ctx, section: id };
      if (!ctx.inside && n.closingElement && n.children.some((c) => c.type === "JSXText" && /\p{L}/u.test(decode(c.raw)))) {
        const nodes = contents(n);
        add("html", n.openingElement.end, n.closingElement.start, nodes, { tag, outer: /^(p|li)$/.test(tag) ? [at(n.start), at(n.end)] : undefined, loc: place(at(n.openingElement.end)), section: tag === "h2" ? ctx.section : undefined });
        ctx = { ...ctx, inside: true };
      }
    }
    if (n.type === "JSXAttribute") {
      if (unseen.has(n.name.name)) return;
      if (n.value?.type === "Literal") { // an attribute written in quotes is HTML, not code
        add("attribute", n.value.start + 1, n.value.end - 1, [{ t: "text", v: decode(cut(n.value.start + 1, n.value.end - 1)), raw: cut(n.value.start + 1, n.value.end - 1) }], { quote: cut(n.value.start, n.value.start + 1) });
        return;
      }
      if (n.name.name === "sections") ctx = { ...ctx, sections: true };
    }
    if (n.type === "Literal" && typeof n.value === "string") {
      add("string", n.start + 1, n.end - 1, [{ t: "text", v: n.value, raw: cut(n.start + 1, n.end - 1) }], { quote: cut(n.start, n.start + 1), slug: ctx.slug, key: ctx.key, section: ctx.entry });
      return;
    }
    if (n.type === "TemplateLiteral") {
      const nodes = [];
      let from = n.start + 1;
      n.quasis.forEach((q, k) => {
        const last = k === n.quasis.length - 1, stop = last ? n.end - 1 : text.lastIndexOf("${", at(n.expressions[k].start)) + shift;
        if (stop > from) nodes.push({ t: "text", v: q.value.cooked, raw: cut(from, stop) });
        if (!last) {
          from = text.indexOf("}", at(n.expressions[k].end)) + 1 + shift;
          nodes.push({ t: "code", src: cut(stop, from) });
        }
      });
      add("string", n.start + 1, n.end - 1, nodes, { quote: "`", slug: ctx.slug, key: ctx.key });
      n.expressions.forEach((x) => visit(x, ctx));
      return;
    }
    if (n.type === "ObjectExpression") {
      const slug = n.properties.find((p) => p.key?.name === "slug")?.value?.value;
      if (slug) ctx = { ...ctx, slug };
    }
    if (n.type === "Property") { visit(n.value, { ...ctx, key: n.key.name ?? n.key.value }); return; }
    if (n.type === "ArrayExpression" && ctx.sections && n.elements.length === 2 && n.elements.every((e) => e.type === "Literal")) ctx = { ...ctx, entry: n.elements[0].value };
    for (const [k, v] of Object.entries(n)) if (k !== "type" && v && typeof v === "object") visit(v, ctx);
  };
  visit(ast.frontmatter?.program?.body, {});
  visit(ast.body, {});
  return found;
}

/** The copy uses curly quotes, so straight ones typed in the editor are converted. */
export const curl = (s, opens = true) => s
  .replace(/(^|[\s(\[“‘—])"/g, (m, a, k) => (a || (k === 0 && opens) ? `${a}“` : "”")).replace(/"/g, "”")
  .replace(/(^|[\s(\[“])'(?!\d0s)/g, (m, a, k) => (a || (k === 0 && opens) ? `${a}‘` : "’")).replace(/'/g, "’");

const write = {
  html: (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\{/g, "&#123;").replace(/\}/g, "&#125;").replace(/ /g, "&nbsp;").replace(/ /g, "&ensp;"),
  attribute: (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/\n/g, "&#10;"),
  string: (s, quote) => s.replace(/\\/g, "\\\\").replaceAll(quote, `\\${quote}`).replace(/\r?\n/g, "\\n").replace(/ /g, "\\u00a0").replace(/\$\{/g, quote === "`" ? "\\${" : "${"),
};

const plain = (nodes) => nodes.map((n) => (n.t === "text" ? n.v : `\u0000${n.i}${n.nodes ? `(${plain(n.nodes)})` : ""}`)).join("");

/** New source for a unit. `parts` is the edited copy: strings, and { i, parts? } for the code and elements it keeps. */
export function compose(unit, parts) {
  const kept = new Map(), texts = new Map();
  const index = (list) => list.forEach((n) => { if (n.t === "text") texts.set(n.v, n.raw); else { kept.set(n.i, n); if (n.nodes) index(n.nodes); } });
  index(unit.nodes);
  const html = unit.kind === "html";
  const render = (list, top) => list.map((p, k) => {
    if (typeof p === "string") {
      let s = html ? squeeze(p) : p;
      if (top && k === 0) s = s.replace(/^[ \t\r\n]+/, "");
      if (top && k === list.length - 1) s = s.replace(/[ \t\r\n]+$/, "");
      if (texts.has(s)) return texts.get(s);
      return write[unit.kind](curl(s, k === 0), unit.quote);
    }
    const n = kept.get(p?.i);
    if (!n) throw new Error("The edit refers to something that is not in this text.");
    return n.t === "code" ? n.src : n.open + render(p.parts ?? [], false) + n.close;
  }).join("");
  const body = render(parts, true);
  if (!body.trim()) throw new Error("This text can’t be left empty.");
  const before = unit.raw.match(/^[ \t\r\n]*/)[0], after = unit.raw.slice(before.length).match(/[ \t\r\n]*$/)[0];
  return before + body + after;
}

const blank = (parts) => parts.every((p) => (typeof p === "string" ? !p.trim() : p.parts && blank(p.parts)));

/** Replace units in one file. Parses the result and checks that nothing outside the edited text moved. */
export async function apply(file, text, edits) {
  const list = await units(file, text);
  const jobs = edits.map(({ id, raw, parts }) => {
    const unit = list.find((u) => u.id === id);
    if (!unit || unit.raw !== raw) throw Object.assign(new Error("The file has changed since this page loaded. Reload the page and try again."), { stale: true });
    if (unit.outer && blank(parts)) { // an emptied paragraph goes, with the line it was on
      let [start, end] = unit.outer;
      const before = text.slice(0, start).match(/\n[ \t]*$/), after = /^[ \t]*(?=\n)/.exec(text.slice(end));
      if (before && after) { start = before.index; end += after[0].length; }
      return { unit, start, end, next: "" };
    }
    return { unit, start: unit.start, end: unit.end, next: compose(unit, parts) };
  }).sort((a, b) => b.unit.start - a.unit.start);
  let out = text;
  for (const { start, end, next } of jobs) out = out.slice(0, start) + next + out.slice(end);
  const redone = await units(file, out).catch(() => { throw new Error("That text would break the page, so it was not saved."); });
  const touched = (u) => jobs.some((j) => j.unit.kind !== "html" ? j.unit === u : u.start >= j.unit.start && u.end <= j.unit.end);
  const rest = list.filter((u) => !touched(u)).map((u) => plain(u.nodes));
  const now = redone.map((u) => plain(u.nodes));
  let k = 0;
  for (const r of rest) { k = now.indexOf(r, k) + 1; if (!k) throw new Error("That text would change something else on the page, so it was not saved."); }
  return out;
}
