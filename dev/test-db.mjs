// Guards the database's own upkeep (functions/_lib/db.js), on a real SQLite: a new database gets every table and every
// change; a database that already has them is left alone; a change that fails stops the count where it held and is the
// first one tried again; and the site's small tables are made once each, apart from the workspace.
// Run: node dev/test-db.mjs  (no dependencies; needs Node 22.13 or later for node:sqlite)
import assert from "node:assert/strict";
let DatabaseSync; try { ({ DatabaseSync } = await import("node:sqlite")); } catch { console.log("database upkeep: skipped (node:sqlite needs Node 22.13+)"); process.exit(0); }

// D1's interface over a local SQLite; a batch is one transaction, as on D1. Every statement run is noted.
function d1(sq, opt = {}) {
  const ran = [];
  const exec = (sql, args, how) => { if (opt.fail && opt.fail(sql)) throw new Error("D1_ERROR: made to fail"); ran.push(sql); return sq.prepare(sql)[how](...args); };
  const stmt = (sql, args = []) => ({ sql, bind: (...a) => stmt(sql, a), run: async () => ({ meta: { changes: exec(sql, args, "run").changes } }),
    first: async () => exec(sql, args, "get") ?? null, all: async () => ({ results: exec(sql, args, "all") }) });
  return { ran, prepare: sql => stmt(sql), batch: async list => { sq.exec("BEGIN"); try { const out = []; for (const s of list) out.push(await s.run()); sq.exec("COMMIT"); return out; } catch (e) { sq.exec("ROLLBACK"); throw e; } } };
}
let n = 0; const instance = () => import(new URL("../functions/_lib/db.js?instance=" + (++n), import.meta.url).href);   // a new worker instance: its own "ready" flags
const changes = ran => ran.filter(s => !/^CREATE (TABLE|INDEX|UNIQUE INDEX) IF NOT EXISTS (?!invoices_dstage)|meta \(k, v\) VALUES \('schema'|^SELECT v FROM meta/.test(s));
const version = sq => +(sq.prepare("SELECT v FROM meta WHERE k='schema'").get() || {}).v || 0;
const columns = (sq, t) => sq.prepare(`PRAGMA table_info(${t})`).all().map(c => c.name);

// a new database: every table, every change, each change once
const sq = new DatabaseSync(":memory:"); let D = d1(sq);
assert.equal(await (await instance()).db({ DB: D }), D, "db(env) hands back the database");
const N = version(sq), first = changes(D.ran);
assert.ok(N >= 31 && first.length === N, "every change ran once, and the count says so (" + N + ")");
for (const [t, c] of [["tasks", "requested_tz"], ["tasks", "invoice_id"], ["projects", "in_pkg"], ["clients", "terms"], ["invoices", "source"], ["invoices", "dstage_id"], ["notify_prefs", "tg_cats"]]) assert.ok(columns(sq, t).includes(c), t + "." + c + " is there");
assert.ok(sq.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table'").get().n >= 27, "the workspace tables are there");

// the same worker instance asks again: nothing is sent to the database at all
const one = await instance(); D = d1(sq); await one.db({ DB: D }); const calm = D.ran.length; await one.db({ DB: D });
assert.equal(D.ran.length, calm, "ready once per instance");
// another instance on a database that is up to date (the live site, every day): no change runs again
assert.deepEqual(changes(D.ran), [], "a database that has every change gets none of them twice");

// a change that fails: the ones before it are counted, it is the first tried again, and nothing before it runs twice
const sq2 = new DatabaseSync(":memory:"), fifth = first[4];
D = d1(sq2, { fail: s => s === fifth });
await assert.rejects((await instance()).db({ DB: D }), /made to fail/, "a failing change is not swallowed");
assert.equal(version(sq2), 4, "the count stops at the last change that held");
D = d1(sq2); await (await instance()).db({ DB: D });
assert.deepEqual(changes(D.ran), first.slice(4), "the next try starts at the change that failed");
assert.equal(version(sq2), N);

// a column another instance added a moment ago (the count not yet moved): counted, not an error
sq2.prepare("UPDATE meta SET v='0' WHERE k='schema'").run();
D = d1(sq2); await (await instance()).db({ DB: D });
assert.equal(version(sq2), N, "«duplicate column» moves the count on");

// no D1 at all (a local run without it): null, and nothing breaks
const none = await instance(); assert.equal(await none.db({}), null); assert.equal(await none.table({}, "limits"), null);

// the site's own tables: each made once per instance, by itself, without the workspace's schema
const sq3 = new DatabaseSync(":memory:"), site = await instance(); D = d1(sq3);
assert.equal(await site.table({ DB: D }, "limits"), D);
assert.deepEqual(sq3.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name), ["limits"], "only the table asked for");
await site.table({ DB: D }, "limits"); assert.equal(D.ran.length, 1, "made once");
await site.table({ DB: D }, "limits", "work_views", "view_hits", "work_likes", "like_seed", "like_hits", "interest", "security_log", "seq", "stats", "csp", "share_opens");
assert.equal(D.ran.length, 12, "the others are made, the first is not made again");
await assert.rejects(site.table({ DB: D }, "no_such_table"), "a table this file does not know is a mistake, not a silent nothing");
// the statements the routes run against them are valid for these tables
sq3.prepare("INSERT INTO limits (k, n, exp) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n").get("a", 1);
sq3.prepare("INSERT INTO seq (name, n) VALUES ('inv', ?) ON CONFLICT(name) DO UPDATE SET n = n + 1 RETURNING n").get(7);
sq3.prepare("INSERT INTO stats (day, data) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET data=excluded.data").run("2026-11-30", "{}");
sq3.prepare("INSERT INTO csp (day, line, n) VALUES (?, ?, 1) ON CONFLICT(day, line) DO UPDATE SET n = n + 1").run("2026-11-30", "x");
sq3.prepare("INSERT INTO share_opens (slug, n, last) VALUES (?, 1, ?) ON CONFLICT(slug) DO UPDATE SET n = n + 1, last = excluded.last").run("s", "t");
sq3.prepare("INSERT INTO security_log (at, kind, ip, city, country, agent, data) VALUES (?,?,?,?,?,?,?)").run("t", "login", "", "", "", "", null);
console.log("database upkeep: ok (" + N + " changes)");
