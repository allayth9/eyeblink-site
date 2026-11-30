// No function is declared twice at the top level of a browser script. The second declaration silently replaces the first for the
// whole scope, and nothing warns: on 30 Nov a new «pill» (the small glass pill that opens a row) replaced the lists' status badge.
// Each site script is its own scope (one function wrapped around the file); the admin panel's scripts are plain <script> files that
// share one scope, so they are read as one. In both, top-level functions sit two spaces in.
// usage: node dev/test-dupes.mjs
import { readFileSync, readdirSync } from "node:fs";
const root = new URL("../", import.meta.url), read = p => readFileSync(new URL(p, root), "utf8");
const list = d => readdirSync(new URL(d, root)).filter(f => f.endsWith(".js") && !f.endsWith(".min.js")).sort().map(f => d + f);
const groups = [...list("assets/js/").map(f => [f, [f]]), ["admin/js/", list("admin/js/")]];
// Found by this check on the day it was written, and left as they were (each needs its own look before one of the pair is renamed):
//   account.js  flash    the later one (a toast) replaces the earlier (a line under the account's heading)
//   admin/js/   payText  04-team.js (a member's payout method) replaces 02-orders.js (the payment methods of a quote or an agreement)
const KNOWN = { "assets/js/account.js": ["flash"], "admin/js/": ["payText"] };
let bad = 0, n = 0, known = 0;
for (const [name, files] of groups) {
  const seen = new Map();
  for (const f of files) for (const m of read(f).matchAll(/^  function ([A-Za-z0-9_$]+)\s*\(/gm)) { n++;
    if (!seen.has(m[1])) { seen.set(m[1], f); continue; }
    if ((KNOWN[name] || []).includes(m[1])) { known++; console.log("known, not yet fixed: " + m[1] + "  (" + seen.get(m[1]) + " and " + f + ")"); continue; }
    bad++; console.log("declared twice: " + m[1] + "  (" + seen.get(m[1]) + " and " + f + ")"); }
}
if (bad) { console.error("FAILED: " + bad + " function name(s) declared twice"); process.exit(1); }
console.log("ok: " + n + " top-level functions in " + groups.length + " scopes, none newly declared twice" + (known ? " (" + known + " known)" : ""));
