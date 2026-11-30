// Reads every module under functions/ and fails on what only shows up when a visitor reaches that line:
//   a name used that is neither declared, imported, nor given by the Workers runtime (a forgotten import);
//   an import of a name its file does not export, or from a file that is not there;
//   modules that import each other in a circle (then what is ready first depends on who was asked first).
// The workspace is spread over several modules (functions/_lib/work/); moving code between them is safe as long as this passes.
// Run from dev/: node check-names.mjs [--notes]   (needs `npm ci`: acorn and eslint-scope; the CI runs it before the e2e tests)
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, posix } from "node:path";
import * as acorn from "acorn";
import { analyze } from "eslint-scope";

// what the Workers runtime gives every module; anything else that is not declared is a mistake
const GLOBALS = new Set(`Array ArrayBuffer Blob Boolean DataView Date Error FormData Headers HTMLRewriter Intl JSON Map Math Number Object Promise Proxy Reflect RegExp Request Response AbortSignal Set String Symbol
  TextDecoder TextEncoder TypeError URL URLSearchParams Uint8Array Uint32Array WeakMap AbortController atob btoa console crypto decodeURIComponent encodeURIComponent escape fetch isFinite isNaN parseFloat parseInt
  setTimeout clearTimeout structuredClone undefined NaN Infinity globalThis caches`.split(/\s+/));
const root = fileURLToPath(new URL("../functions", import.meta.url)).replace(/\\/g, "/");
const list = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? list(p) : n.endsWith(".js") ? [p.replace(/\\/g, "/")] : []; });
const short = f => f.slice(root.length - "functions".length), errors = [], notes = [], M = new Map();

for (const f of list(root)) {
  const src = readFileSync(f, "utf8"), line = pos => src.slice(0, pos).split("\n").length; let ast;
  try { ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module", ranges: true }); } catch (e) { errors.push(`${short(f)}: does not parse: ${e.message}`); continue; }
  const sm = analyze(ast, { ecmaVersion: 2022, sourceType: "module" }), mod = sm.globalScope.childScopes[0], exports = new Set(), imports = [];
  for (const r of sm.globalScope.through) if (!GLOBALS.has(r.identifier.name)) errors.push(`${short(f)}:${line(r.identifier.start)}: «${r.identifier.name}» is used but never declared or imported`);
  for (const n of ast.body) {
    if (n.type === "ExportNamedDeclaration") { if (n.declaration) (n.declaration.declarations || [n.declaration]).forEach(d => exports.add(d.id.name)); n.specifiers.forEach(s => exports.add(s.exported.name)); }
    if (n.type === "ExportDefaultDeclaration") exports.add("default");
    if (n.type === "ImportDeclaration") for (const s of n.specifiers) imports.push({ from: n.source.value, name: s.type === "ImportSpecifier" ? s.imported.name : s.type === "ImportDefaultSpecifier" ? "default" : "*", line: line(n.start) });
  }
  for (const v of mod.variables) { const d = v.defs[0]; if (!d) continue;
    if (d.type === "ImportBinding" ? !v.references.length : !v.references.some(r => !r.init) && !exports.has(v.name)) notes.push(`${short(f)}: «${v.name}» is ${d.type === "ImportBinding" ? "imported" : "declared"} and never used`); }
  M.set(f, { exports, imports, deps: new Set() });
}
for (const [f, m] of M) for (const i of m.imports) {
  if (!i.from.startsWith(".")) { errors.push(`${short(f)}:${i.line}: imports from «${i.from}»: the site has no packages, only its own files`); continue; }
  const to = posix.normalize(posix.join(posix.dirname(f), i.from)), t = M.get(to);
  if (!t) errors.push(`${short(f)}:${i.line}: imports from «${i.from}», which is not a file`);
  else if (i.name !== "*" && !t.exports.has(i.name)) errors.push(`${short(f)}:${i.line}: imports «${i.name}» from «${i.from}», which does not export it`);
  if (t) m.deps.add(to);
}
const state = new Map(), walk = (f, path) => { if (state.get(f) === 2) return; if (state.get(f) === 1) { errors.push("modules import each other in a circle: " + path.slice(path.indexOf(f)).concat(f).map(short).join(" → ")); return; }
  state.set(f, 1); for (const d of M.get(f).deps) walk(d, path.concat(f)); state.set(f, 2); };
for (const f of M.keys()) walk(f, []);

if (process.argv.includes("--notes")) console.log(notes.join("\n"));
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`names and imports: ok (${M.size} modules${notes.length ? ", " + notes.length + " names never used: --notes lists them" : ""})`);
