// A request that breaks on the server (functions/_middleware.js, functions/_lib/errors.js): the visitor gets a plain 500,
// the error is counted in D1 once per error per hour, and the studio hears of it on Telegram the first time in each hour,
// from the live site only, with the route and the error and never what was sent (query, token, quoted input).
// Run: node dev/test-errors.mjs  (no dependencies; needs Node 22.13 or later for node:sqlite)
import assert from "node:assert/strict";
let DatabaseSync; try { ({ DatabaseSync } = await import("node:sqlite")); } catch { console.log("server errors: skipped (node:sqlite needs Node 22.13+)"); process.exit(0); }

const told = [];
globalThis.fetch = async (url, init) => {
  if (!String(url).startsWith("https://api.telegram.org/")) throw new Error("unexpected fetch: " + url);
  told.push(JSON.parse(init.body).text); return new Response(JSON.stringify({ ok: true }));
};
const { onRequest } = await import("../functions/_middleware.js");
const { routeOf, errorText } = await import("../functions/_lib/errors.js");

// D1's interface over a local SQLite (as in test-db.mjs)
function d1(sq) {
  const stmt = (sql, args = []) => ({ bind: (...a) => stmt(sql, a), run: async () => sq.prepare(sql).run(...args), first: async () => sq.prepare(sql).get(...args) ?? null, all: async () => ({ results: sq.prepare(sql).all(...args) }) });
  return { prepare: sql => stmt(sql), batch: async list => { for (const s of list) await s.run(); } };
}
const sq = new DatabaseSync(":memory:");
const env = { DB: d1(sq), TELEGRAM_TOKEN: "1:test", TELEGRAM_CHAT: "1", CF_PAGES_COMMIT_SHA: "b1dcb894dee24b98" };
async function call(url, { method = "GET", fail, on = env } = {}) {
  const waits = [], ctx = { request: new Request(url, { method }), env: on, waitUntil: p => waits.push(p),
    next: async () => { if (fail) throw fail; return new Response('{"ok":true}', { headers: { "content-type": "application/json" } }); } };
  const res = await onRequest(ctx); await Promise.all(waits); return res;
}
const rows = () => sq.prepare("SELECT route, method, message, n FROM errors ORDER BY route, message").all().map(r => ({ ...r }));

// the pure parts: the route keeps no secret, the error keeps no quoted input
assert.equal(routeOf("/api/work"), "/api/work"); assert.equal(routeOf("/api/files/abc/def"), "/api/files");
assert.equal(routeOf("/d/9f8e7d6c5b4a"), "/d"); assert.equal(routeOf("/"), "/");
assert.equal(errorText(new SyntaxError('Unexpected token \'a\', "a secret note" is not valid JSON')), `SyntaxError: Unexpected token 'a', "…" is not valid JSON`);

// a request that works is left as it was, with the site's headers
let res = await call("https://eyeblinkstudio.com/api/health");
assert.equal(res.status, 200); assert.equal(res.headers.get("x-frame-options"), "SAMEORIGIN"); assert.equal(told.length, 0);

// a request that breaks: 500 for the visitor, one row, one note with the route and the error
const nul = new TypeError("Cannot read properties of null (reading 'action')");
res = await call("https://eyeblinkstudio.com/api/work?token=abc123", { method: "POST", fail: nul });
assert.equal(res.status, 500); assert.deepEqual(await res.json(), { ok: false, error: "server" });
assert.equal(res.headers.get("x-content-type-options"), "nosniff", "the site's headers on the error too");
assert.deepEqual(rows(), [{ route: "/api/work", method: "POST", message: "TypeError: Cannot read properties of null (reading 'action')", n: 1 }]);
assert.equal(told.length, 1);
assert.match(told[0], /^⚠️ خطأ في الموقع\nتعطّل طلب على المسار \/api\/work \(POST\)\.\nالخطأ: TypeError: Cannot read properties of null \(reading 'action'\)\nالنسخة: b1dcb89\nالوقت: /);
assert.ok(!told[0].includes("abc123") && !told[0].includes("token"), "no query string in the note");

// the same error again within the hour: counted, not told again
await call("https://eyeblinkstudio.com/api/work", { method: "POST", fail: nul });
assert.equal(rows()[0].n, 2); assert.equal(told.length, 1);

// another worker instance (its own memory): the count in D1 alone keeps it from telling again
const other = await import("../functions/_lib/errors.js?instance=2");
await other.reportError(env, new Request("https://eyeblinkstudio.com/api/work", { method: "POST" }), nul);
assert.equal(rows()[0].n, 3); assert.equal(told.length, 1, "D1's count, not only this instance's memory");

// a page whose link carries a token: the route is its first segment only, and pages get plain text
res = await call("https://eyeblinkstudio.com/d/9f8e7d6c5b4a3f2e", { fail: new Error("sheet not found") });
assert.equal(res.status, 500); assert.equal(await res.text(), "Server error");
assert.equal(told.length, 2); assert.ok(told[1].includes("المسار /d (GET)") && !told[1].includes("9f8e7d6c"), "the token stays out");

// the error went on in earlier hours: the note says how often in the last day
const hourAgo = new Date(Date.now() - 3600e3).toISOString().slice(0, 13), boom = new RangeError("Invalid time value");
sq.prepare("INSERT INTO errors (key, hour, route, method, message, n) VALUES (?, ?, '/api/docs', 'POST', ?, 3)").run("POST /api/docs " + errorText(boom), hourAgo, errorText(boom));
await call("https://eyeblinkstudio.com/api/docs", { method: "POST", fail: boom });
assert.equal(told.length, 3); assert.ok(told[2].includes("تكرّر 3 مرات خلال آخر 24 ساعة."), told[2]);

// a local copy or a preview: counted, never told
await call("http://localhost:8790/api/team", { method: "POST", fail: new Error("local only") });
assert.ok(rows().some(r => r.route === "/api/team")); assert.equal(told.length, 3);

// D1 itself failing: the visitor still gets the plain 500, the studio is told once, not on every request
const broken = { ...env, DB: { prepare() { throw new Error("D1_ERROR: storage unavailable"); }, batch: async () => { throw new Error("D1_ERROR: storage unavailable"); } } };
const down = new Error("D1_ERROR: storage unavailable");
res = await call("https://eyeblinkstudio.com/api/account", { method: "POST", fail: down, on: broken });
assert.equal(res.status, 500); assert.equal(told.length, 4);
await call("https://eyeblinkstudio.com/api/account", { method: "POST", fail: down, on: broken });
assert.equal(told.length, 4, "once an hour, even without D1");

// Telegram not set up (a site without the secrets): nothing breaks
res = await call("https://eyeblinkstudio.com/api/views", { method: "POST", fail: new Error("no telegram"), on: { DB: env.DB } });
assert.equal(res.status, 500); assert.equal(told.length, 4);

console.log("server errors: ok");
