// Every stylesheet the site serves closes what it opens: no stray «}» (a browser drops the rule after one, silently: on 1 Dec the
// install sheet lost its position:fixed that way and opened below the screen) and nothing left open; and no «(» left open inside a rule
// (on 6 Dec a cut «rotateX(5» swallowed every rule after it, the price list's tabs among them). Comments and strings are skipped.
// usage: node dev/test-css.mjs
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url));
// usage with paths checks those files instead: node dev/test-css.mjs some.css
const args = process.argv.slice(2);
const files = args.length ? args : ["assets/css", "admin"].flatMap(d => readdirSync(join(root, d)).filter(f => f.endsWith(".css")).map(f => join(d, f)));
let bad = 0;
for (const f of files) {
  const t = readFileSync(args.length ? f : join(root, f), "utf8");
  let depth = 0, par = 0, line = 1, i = 0, q = "";
  for (; i < t.length; i++) {
    const c = t[i];
    if (c === "\n") line++;
    if (q) { if (c === "\\") { i++; continue; } if (c === q) q = ""; continue; }
    if (c === "/" && t[i + 1] === "*") { const e = t.indexOf("*/", i + 2); const skip = t.slice(i, e < 0 ? t.length : e + 2); line += (skip.match(/\n/g) || []).length; i = (e < 0 ? t.length : e + 1); continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === "(") par++;
    if (c === ")") par--;
    if (c === "{") depth++;
    if ((c === "{" || c === "}" || c === ";") && par !== 0) { console.log("FAIL " + f + ":" + line + " a «(» left open (or a stray «)») before «" + c + "»"); bad++; par = 0; }
    if (c === "}") { depth--; if (depth < 0) { console.log("FAIL " + f + ":" + line + " a «}» closes nothing"); bad++; depth = 0; } }
  }
  if (depth !== 0) { console.log("FAIL " + f + ": " + depth + " block(s) left open"); bad++; }
}
console.log(bad ? bad + " problem(s)" : "ok: " + files.length + " stylesheets close what they open");
process.exit(bad ? 1 : 0);
