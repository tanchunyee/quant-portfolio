// Works out which piece of copy in the source produced the text on screen. Used in the browser and by the tests.
const literal = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*");
const cache = new WeakMap();

function pattern(unit) {
  if (cache.has(unit)) return cache.get(unit);
  let letters = 0, gaps = 0;
  const build = (nodes) => nodes.map((n) => {
    if (n.t === "text") { letters += (n.v.match(/\p{L}/gu) ?? []).length; return literal(n.v); }
    if (n.t === "el") return build(n.nodes);
    gaps++;
    return "([\\s\\S]*?)";
  }).join("");
  const re = new RegExp(`^\\s*${build(unit.nodes)}\\s*$`);
  const made = { re, letters, gaps };
  cache.set(unit, made);
  return made;
}

/** The text each piece of code produced, in order, or null if this unit did not produce `text`. */
export function values(unit, text) {
  const m = pattern(unit).re.exec(text);
  return m && m.slice(1).map((s) => s.replace(/\s+/g, " "));
}

/** The element's own source, if its text still matches. Astro's column can be slightly off, so take the nearest on that line. */
export function byPlace(units, { file, loc, text, tag }) {
  const [line, column] = loc.split(":").map(Number);
  const away = (u) => Math.abs(Number(u.loc.split(":")[1]) - column);
  return units.filter((u) => u.kind === "html" && u.tag === tag && u.loc.startsWith(`${line}:`) && file.endsWith(`/${u.file}`) && values(u, text))
    .sort((a, b) => away(a) - away(b)).find((u) => away(u) < 8);
}

/** Strings in the code that read as `text`, best first. `slug` is the study the text belongs to, `page` the page's own file. */
export function byText(units, { text, file, slug, page, menu }) {
  const rank = (u) => (u.slug ? (u.slug === slug ? 0 : 4) : file?.endsWith(`/${u.file}`) ? 1 : u.file === page ? 2 : 3);
  const named = (u) => Number((u.key === "nav") === Boolean(menu)); // a study has one name in the menu and another on its page
  const hits = units.filter((u) => {
    if (u.kind === "html" || (u.slug && slug && u.slug !== slug)) return false;
    const { letters, gaps } = pattern(u);
    return letters >= (gaps ? (u.file === page ? 3 : 4) : 2) && values(u, text);
  });
  return hits.sort((a, b) => pattern(b).letters - pattern(a).letters || rank(a) - rank(b) || named(b) - named(a))
    .filter((u, _, all) => pattern(u).letters === pattern(all[0]).letters && rank(u) === rank(all[0]));
}
