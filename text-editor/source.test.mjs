import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { byText, values } from "./match.js";
import { apply, compose, curl, units } from "./source.mjs";

const root = new URL("../", import.meta.url);
const files = readdirSync(new URL("src", root), { recursive: true }).filter((f) => /\.(astro|ts)$/.test(f) && !f.includes(".test.")).map((f) => `src/${f}`);
const load = (f) => readFileSync(new URL(f, root), "utf8");
const parts = (nodes) => nodes.map((n) => (n.t === "text" ? n.v : { i: n.i, parts: n.nodes && parts(n.nodes) }));
const page = `---
const n: number = 3;
const s = [{ slug: "one", answer: \`Earned \${n.toFixed(1)} bp, “net”.\` }, { slug: "two", answer: "Earned it." }];
---
<h1>Tests</h1>
<section id="start">
  <p>
    I ran {n} <a href="/x">tests &amp; checks</a>, at 5&nbsp;bp.
  </p>
</section>
`;
const pick = async (has) => (await units("src/a.astro", page)).find((u) => u.raw.includes(has));
const edit = async (has, change) => { const u = await pick(has); return apply("src/a.astro", page, [{ id: u.id, raw: u.raw, parts: change(parts(u.nodes)) }]); };

test("saving any text on the site without changing it leaves the file exactly as it was", async () => {
  let n = 0;
  for (const f of files) for (const u of await units(f, load(f))) {
    n++;
    if (u.raw.trim()) assert.equal(compose(u, parts(u.nodes)), u.raw, `${u.id} ${u.raw}`);
  }
  assert.ok(n > 1000, `${n} units`);
});

test("a paragraph keeps its number, its link and its indentation", async () => {
  const out = await edit("I ran", (p) => ["We completed ", p[1], " ", { i: p[3].i, parts: ["checks"] }, ", at 5 bp."]);
  assert.equal(out, page.replace("I ran {n} <a href=\"/x\">tests &amp; checks</a>, at 5&nbsp;bp.", "We completed {n} <a href=\"/x\">checks</a>, at 5&nbsp;bp."));
});

test("a template string keeps its expressions", async () => {
  const out = await edit("Earned ${", (p) => ["Lost ", p[1], " bp."]);
  assert.ok(out.includes("`Lost ${n.toFixed(1)} bp.`"));
});

test("characters that mean something in code are written as text", async () => {
  const html = await edit("Tests", () => ["a < b {n} & c"]);
  assert.ok(html.includes("<h1>a &lt; b &#123;n&#125; &amp; c</h1>"));
  const tpl = await edit("Earned ${", () => ["a `b` ${n} \\ c"]);
  const u = (await units("src/a.astro", tpl)).find((x) => x.key === "answer");
  assert.equal(u.nodes.length, 1);
  assert.equal(u.nodes[0].v, "a `b` ${n} \\ c");
});

test("straight quotes become curly", () => {
  assert.equal(curl(`I'm "sure" ('yes')`), "I’m “sure” (‘yes’)");
  assert.equal(curl(`" more`, false), "” more");
});

test("emptying a paragraph removes it, and only it", async () => {
  const out = await edit("I ran", () => [" "]);
  assert.ok(out.includes('<section id="start">\n</section>'), out);
});

test("an empty text and a stale page are refused", async () => {
  await assert.rejects(edit("Tests", () => ["  "]), /empty/);
  const u = await pick("Tests");
  await assert.rejects(apply("src/a.astro", page.replace("Tests", "Other"), [{ id: u.id, raw: u.raw, parts: ["x"] }]), (e) => e.stale);
});

test("text on screen is traced to the study it belongs to", async () => {
  const all = await units("src/a.astro", page);
  assert.deepEqual(values(await pick("Earned ${"), "Earned 3.0 bp, “net”."), ["3.0"]);
  assert.equal(byText(all, { text: "Earned it.", slug: "two" })[0].slug, "two");
  assert.equal(byText(all, { text: "Earned it.", slug: "one" }).length, 0);
});
