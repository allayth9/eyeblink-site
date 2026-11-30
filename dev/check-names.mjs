// Reads every module under functions/ and guard/ and fails on what only shows up when a visitor reaches that line, and on what
// is left lying around:
//   1. a name used that is neither declared, imported, nor given by the Workers runtime (a forgotten import);
//   2. an import of a name its file does not export, or from a file that is not there;
//   3. modules that import each other in a circle (then what is ready first depends on who was asked first);
//   4. a name nothing uses: an import, a declaration, a variable or a parameter that is never read, and an export that
//      no module imports (a test in dev/ that loads the file and names the export counts as a user).
// The server is spread over many small modules; moving code between them is safe as long as this passes.
// Run from dev/: npm run names   (needs `npm ci`: acorn and eslint-scope; the CI runs it before the e2e tests)
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, posix, basename } from "node:path";
import * as acorn from "acorn";
import { analyze } from "eslint-scope";

// what the Workers runtime gives every module; anything else that is not declared is a mistake
const GLOBALS = new Set(`Array ArrayBuffer Blob Boolean DataView Date Error FormData Headers HTMLRewriter Intl JSON Map Math Number Object Promise Proxy Reflect RegExp Request Response AbortSignal Set String Symbol
  TextDecoder TextEncoder TypeError URL URLSearchParams Uint8Array Uint32Array WeakMap AbortController atob btoa console crypto decodeURIComponent encodeURIComponent escape fetch isFinite isNaN parseFloat parseInt
  setTimeout clearTimeout structuredClone undefined NaN Infinity globalThis caches`.split(/\s+/));
const here = p => fileURLToPath(new URL(p, import.meta.url)).replace(/\\/g, "/");
const repo = here(".."), roots = [here("../functions"), here("../guard")];
// (a dot-folder is a tool's own output, such as wrangler's .wrangler/, never source)
const list = d => readdirSync(d).filter(n => !n.startsWith(".")).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? list(p) : n.endsWith(".js") ? [p.replace(/\\/g, "/")] : []; });
const tests = [...readdirSync(here(".")).filter(n => /^test-.*\.mjs$/.test(n)).map(n => here("./" + n)), ...readdirSync(here("./e2e")).filter(n => n.endsWith(".mjs")).map(n => here("./e2e/" + n))].map(f => readFileSync(f, "utf8"));
const short = f => f.slice(repo.replace(/\/$/, "").length + 1), errors = [], M = new Map();
const within = (inner, outer) => outer.range[0] <= inner.range[0] && inner.range[1] <= outer.range[1];

for (const f of roots.flatMap(list)) {
  const src = readFileSync(f, "utf8"), line = pos => src.slice(0, pos).split("\n").length, at = pos => `${short(f)}:${line(pos)}: `; let ast;
  try { ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module", ranges: true }); } catch (e) { errors.push(`${short(f)}: does not parse: ${e.message}`); continue; }
  const sm = analyze(ast, { ecmaVersion: 2022, sourceType: "module" }), mod = sm.globalScope.childScopes[0], exports = new Map(), imports = [];
  for (const r of sm.globalScope.through) if (!GLOBALS.has(r.identifier.name)) errors.push(at(r.identifier.start) + `«${r.identifier.name}» is used but never declared or imported`);
  for (const n of ast.body) {
    if (n.type === "ExportNamedDeclaration") { if (n.declaration) (n.declaration.declarations || [n.declaration]).forEach(d => exports.set(d.id.name, n.start)); n.specifiers.forEach(s => exports.set(s.exported.name, n.start)); }
    if (n.type === "ExportDefaultDeclaration") exports.set("default", n.start);
    if (n.type === "ImportDeclaration") for (const s of n.specifiers) imports.push({ from: n.source.value, name: s.type === "ImportSpecifier" ? s.imported.name : s.type === "ImportDefaultSpecifier" ? "default" : "*", pos: n.start });
  }
  // never read: at the top of the module (an export is judged below, once every module's imports are known), then inside functions
  for (const v of mod.variables) { const d = v.defs[0]; if (!d || exports.has(v.name)) continue;
    if (d.type === "ImportBinding" ? !v.references.length : !v.references.some(r => !r.init)) errors.push(at(d.name.start) + `«${v.name}» is ${d.type === "ImportBinding" ? "imported" : "declared"} and never used`); }
  for (const sc of sm.scopes) { if (sc.type === "global" || sc.type === "module") continue;
    for (const v of sc.variables) { const d = v.defs[0]; if (!d || v.name === "arguments" || v.name.startsWith("_") || d.type === "CatchClause" || v.references.some(r => r.isRead())) continue;
      if (d.type === "Parameter") {   // a plain parameter has to stay when one after it is read (it holds the place)
        const ps = d.node.params, i = ps.findIndex(p => within(d.name, p));
        const read = p => sc.variables.some(w => w.defs[0] && w.defs[0].type === "Parameter" && within(w.defs[0].name, p) && w.references.some(r => r.isRead()));
        if (ps[i].type === "Identifier" && ps.slice(i + 1).some(read)) continue; }
      errors.push(at(d.name.start) + `«${v.name}» is ${d.type === "Parameter" ? "a parameter" : "a variable"} that is never read`); } }
  M.set(f, { exports, imports, at, deps: new Set(), asked: new Set() });
}
for (const [f, m] of M) for (const i of m.imports) {
  if (!i.from.startsWith(".")) { errors.push(m.at(i.pos) + `imports from «${i.from}»: the site has no packages, only its own files`); continue; }
  const t = M.get(posix.normalize(posix.join(posix.dirname(f), i.from)));
  if (!t) errors.push(m.at(i.pos) + `imports from «${i.from}», which is not a file`);
  else if (i.name !== "*" && !t.exports.has(i.name)) errors.push(m.at(i.pos) + `imports «${i.name}» from «${i.from}», which does not export it`);
  if (t) { m.deps.add(posix.normalize(posix.join(posix.dirname(f), i.from))); t.asked.add(i.name); }
}
// an export is a promise to other modules: one nobody takes up is either dead or should not be exported
const tested = (f, n) => tests.some(t => t.includes(basename(f)) && new RegExp("\\b" + n + "\\b").test(t));
// (a route's onRequest… and a Worker's default export are taken up by the platform itself)
for (const [f, m] of M) for (const [n, pos] of m.exports) if (!/^onRequest/.test(n) && n !== "default" && !m.asked.has(n) && !m.asked.has("*") && !tested(f, n))
  errors.push(m.at(pos) + `«${n}» is exported and nothing imports it`);
const state = new Map(), walk = (f, path) => { if (state.get(f) === 2) return; if (state.get(f) === 1) { errors.push("modules import each other in a circle: " + path.slice(path.indexOf(f)).concat(f).map(short).join(" → ")); return; }
  state.set(f, 1); for (const d of M.get(f).deps) walk(d, path.concat(f)); state.set(f, 2); };
for (const f of M.keys()) walk(f, []);

if (errors.length) { console.error(errors.sort().join("\n") + "\n" + errors.length + " to fix"); process.exit(1); }
console.log(`names and imports: ok (${M.size} modules)`);
