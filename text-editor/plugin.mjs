// Adds the text editor to the local dev server. It is only loaded by `npm run edit`, so the published site never contains it.
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { apply, units } from "./source.mjs";

const shared = ["src/layouts", "src/components", "src/data", "src/scripts"];

export default function textEditor() {
  return {
    name: "text-editor",
    hooks: {
      "astro:config:setup": ({ command, injectScript }) => {
        if (command !== "dev") return;
        // In development Astro marks every element with the line it came from, then its toolbar removes the marks. Note them first.
        injectScript("head-inline", `(() => {
          const places = window.__textEditorPlaces = new WeakMap();
          const note = (e) => { if (e.dataset?.astroSourceFile) places.set(e, { file: e.dataset.astroSourceFile, loc: e.dataset.astroSourceLoc }); };
          const watch = new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) { note(n); n.querySelectorAll("*").forEach(note); } });
          watch.observe(document.documentElement, { childList: true, subtree: true });
          addEventListener("load", () => watch.disconnect());
        })();`);
        injectScript("page", 'import "/text-editor/client.js";');
      },
      "astro:server:setup": ({ server }) => serve(server, server.config.root),
    },
  };
}

function serve(server, root) {
  const undo = [];
  const read = (f) => readFile(join(root, f), "utf8");

  const pageFile = (path) => {
    const name = path.replace(/\/$/, "").replace(/\.html$/, "") || "/index";
    return /^(\/[\w-]+)+$/.test(name) ? `src/pages${name}.astro` : null;
  };
  const everything = async (path) => {
    const files = [pageFile(path)];
    for (const dir of shared) for (const f of await readdir(join(root, dir))) if (/\.(astro|ts)$/.test(f) && !f.includes(".test.")) files.push(`${dir}/${f}`);
    return { page: files[0], units: (await Promise.all(files.filter(Boolean).map(async (f) => units(f, await read(f)).catch(() => [])))).flat() };
  };

  const save = async ({ edits }) => {
    const file = edits[0].id.replace(/:\d+:\d+$/, "");
    if (!/^src\/[\w/-]+\.(astro|ts)$/.test(file) || !edits.every((e) => e.id.startsWith(`${file}:`))) throw new Error("That text is outside the site’s source files.");
    const before = await read(file);
    const jobs = [...edits];
    // a section heading and its entry in the menu are written separately in the source, so keep them the same
    const list = await units(file, before), unit = list.find((u) => u.id === edits[0].id);
    const twin = unit?.section && list.find((u) => u !== unit && u.section === unit.section && u.kind !== unit.kind && u.raw === unit.raw);
    if (twin) jobs.push({ id: twin.id, raw: twin.raw, parts: edits[0].parts });
    const after = await apply(file, before, jobs);
    if (after !== before) { await writeFile(join(root, file), after); undo.push({ file, before, after }); }
    return { file, changed: after !== before, menu: Boolean(twin), undo: undo.length };
  };

  const revert = async () => {
    const last = undo.at(-1);
    if (!last) throw new Error("There is nothing to undo.");
    if ((await read(last.file)) !== last.after) { undo.length = 0; throw new Error(`${last.file} has changed since that edit, so it can’t be undone here.`); }
    await writeFile(join(root, last.file), last.before);
    undo.pop();
    return { file: last.file, changed: true, undo: undo.length };
  };

  let queue = Promise.resolve();
  server.middlewares.use("/__text-editor", async (req, res) => {
    const reply = (status, body) => { res.statusCode = status; res.setHeader("content-type", "application/json"); res.end(JSON.stringify(body)); };
    try {
      const url = new URL(req.url, "http://localhost");
      if (req.method === "GET" && url.pathname === "/units") return reply(200, { ...(await everything(url.searchParams.get("page") ?? "/")), undo: undo.length });
      // only this site's own pages may change files
      if (req.method !== "POST" || req.headers.origin !== `http://${req.headers.host}` || req.headers["content-type"] !== "application/json") return reply(403, { error: "Not allowed." });
      let body = "";
      for await (const chunk of req) body += chunk;
      const job = url.pathname === "/save" ? () => save(JSON.parse(body)) : url.pathname === "/undo" ? revert : null;
      if (!job) return reply(404, { error: "Not found." });
      const done = queue.then(job);
      queue = done.catch(() => {});
      reply(200, await done);
    } catch (e) {
      reply(e.stale ? 409 : 400, { error: e.message });
    }
  });
}
