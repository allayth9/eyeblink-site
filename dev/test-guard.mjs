// The guard (guard/worker.js), run through days and hours: silent while the site is well and through a single failed
// check; one note when the site has failed two checks in a row and one when it is back; a daily note at 10:00 (Damascus)
// only when the newest weekly backup is more than 8 days old; the week in a few lines each Sunday at 10:00, once.
// Its state is written to KV only when something changes.
// Run: node dev/test-guard.mjs  (no dependencies; needs Node 22.13 or later for node:sqlite)
import assert from "node:assert/strict";
let DatabaseSync; try { ({ DatabaseSync } = await import("node:sqlite")); } catch { console.log("guard: skipped (node:sqlite needs Node 22.13+)"); process.exit(0); }

const told = []; let site = null, ticks = 0, tickFails = false;
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith("https://api.telegram.org/")) { told.push(JSON.parse(init.body).text); return new Response(JSON.stringify({ ok: true })); }
  if (String(url) === "https://eyeblinkstudio.com/api/health" && site) return site();
  if (String(url) === "https://eyeblinkstudio.com/api/tick") { ticks++; if (tickFails) throw new Error("tick broke"); return new Response(null, { status: 204 }); }
  throw new Error("unexpected fetch: " + url);
};
const { watch, health, tick } = await import("../guard/worker.js");

function d1(sq) {
  const stmt = (sql, args = []) => ({ bind: (...a) => stmt(sql, a), run: async () => sq.prepare(sql).run(...args), first: async () => sq.prepare(sql).get(...args) ?? null, all: async () => ({ results: sq.prepare(sql).all(...args) }) });
  return { prepare: sql => stmt(sql), batch: async list => { for (const s of list) await s.run(); } };
}
const kv = new Map(); let writes = 0;
const backups = [];
const env = {
  EB: { get: async k => kv.get(k) ?? null, put: async (k, v) => { writes++; kv.set(k, v); } },
  DB: d1(new DatabaseSync(":memory:")),
  R2: { list: async ({ prefix, delimiter }) => ({ objects: backups.filter(o => o.key.startsWith(prefix) && !(delimiter && o.key.slice(prefix.length).includes(delimiter))) }) },
  TELEGRAM_TOKEN: "1:test", TELEGRAM_CHAT: "1",
};
const well = async () => ({ ok: true, commit: "b1dcb89" }), sick = async () => ({ ok: false, why: "خطأ 522 (تعذّر الوصول إلى الخادم)" });
const state = () => JSON.parse(kv.get("guard:state") || "{}");
const at = iso => new Date(iso), mins = (d, m) => new Date(+d + m * 60000), days = (d, n) => new Date(+d - n * 864e5);
const weekday = d => new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Damascus", weekday: "short" }).format(d);
const backup = (d, name = d.toISOString().replace(/[:.]/g, "-").slice(0, 19) + ".ebk") => backups.push({ key: "backups/" + name, uploaded: d });

// the first run: until Telegram takes a note (no secrets yet), the guard says hello again on each run; once, after that
const t = at("2026-12-01T06:00:00Z"); assert.equal(weekday(t), "Tue");   // a Tuesday, 09:00 in Damascus (UTC+3)
backup(days(t, 2));
const bare = { ...env, TELEGRAM_TOKEN: undefined };
await watch(bare, mins(t, -10), well); assert.deepEqual([told.length, writes], [0, 0], "no secrets: nothing sent, nothing written");
await watch(env, mins(t, -5), well);
assert.deepEqual(told, ["🛡 الحارس يعمل\nيفحص eyeblinkstudio.com كل 5 دقائق، ويخبرك هنا إن توقّف أو تأخرت النسخة الاحتياطية.\nالموقع الآن: يعمل، النسخة b1dcb89."]);
told.length = 0; writes = 0;
// the site is well: nothing is said or written, and the site's own jobs are started (api/tick)
ticks = 0; await watch(env, t, well); assert.deepEqual([told.length, writes, ticks], [0, 0, 1]);
// a tick that breaks changes nothing for the guard
tickFails = true; await tick(); await watch(env, mins(t, 1), well); tickFails = false;
assert.deepEqual([told.length, writes, ticks], [0, 0, 3]);

// one failed check: quiet (a blip); a second: the note, saying since when and the last answer
ticks = 0; await watch(env, mins(t, 5), sick); assert.equal(told.length, 0); assert.equal(state().fails, 1);
assert.equal(ticks, 0, "no jobs started while the site is not well");
await watch(env, mins(t, 10), sick); assert.equal(told.length, 1);
assert.match(told[0], /^🔴 الموقع لا يستجيب\neyeblinkstudio\.com لم يُجب على فحصين متتاليين، منذ 9:05 .\.\nآخر جواب: خطأ 522 \(تعذّر الوصول إلى الخادم\)\.\nستصلك رسالة حين يعود\.$/);
// still down: nothing more is said, and nothing more is written
const w = writes; await watch(env, mins(t, 15), sick); await watch(env, mins(t, 20), sick);
assert.equal(told.length, 1); assert.equal(writes, w, "a long outage spends no KV writes");
// back: how long it stopped, from when to when, and the version that answers
await watch(env, mins(t, 25), well); assert.equal(told.length, 2);
assert.match(told[1], /^🟢 عاد الموقع\nتوقّف 20 دقيقة، من 9:05 . إلى 9:25 .\.\nالنسخة: b1dcb89$/);
assert.equal(state().outages.length, 1); assert.equal(state().fails, undefined);
// well again: no note, no write
const w2 = writes; await watch(env, mins(t, 30), well); assert.deepEqual([told.length, writes], [2, w2]);
// a blip: one failed check, then well: nothing said
await watch(env, mins(t, 35), sick); await watch(env, mins(t, 40), well); assert.equal(told.length, 2);
// a long outage: hours and minutes
await watch(env, mins(t, 45), sick); await watch(env, mins(t, 50), sick); await watch(env, mins(t, 45 + 140), well);
assert.equal(told.length, 4); assert.ok(told[3].startsWith("🟢 عاد الموقع\nتوقّف ساعتين و20 دقيقة"), told[3]); told.length = 2;

// 10:00 that day: the newest backup is two days old, nothing to say; the check is done once that day
const ten = at("2026-12-01T07:00:00Z"); await watch(env, ten, well); assert.equal(told.length, 2); assert.equal(state().daily, "2026-12-01");
// the next day at 10:00, the newest weekly backup 9 days old (a newer purge copy does not count): one note, once
backups.length = 0; const wed = at("2026-12-02T07:00:00Z"); backup(days(wed, 9));
backups.push({ key: "backups/purge/x.json", uploaded: days(wed, 1) }, { key: "backups/notes.txt", uploaded: days(wed, 1) });
await watch(env, wed, well); await watch(env, mins(wed, 5), well);
assert.equal(told.length, 3);
assert.match(told[2], /^🗄 النسخة الاحتياطية متأخرة\nآخر نسخة أسبوعية صُنعت قبل 9 أيام \(23 نوفمبر\)\.\nتُصنع النسخة حين تُفتح لوحة التحكم، فافتحها مرة:\nhttps:\/\/eyeblinkstudio\.com\/admin\/$/);
// no weekly backup at all
backups.length = 0; await watch(env, at("2026-12-03T07:00:00Z"), well);
assert.ok(told[3].includes("لا توجد نسخة أسبوعية بعد."), told[3]);

// Sunday 10:00: the week, once (two server errors this week, one outage earlier, a backup two days old)
const sun = at("2026-12-06T07:00:00Z"); assert.equal(weekday(sun), "Sun");
backup(days(sun, 2));
const hourOf = d => d.toISOString().slice(0, 13);
await env.DB.batch([env.DB.prepare("CREATE TABLE IF NOT EXISTS errors (key TEXT NOT NULL, hour TEXT NOT NULL, route TEXT NOT NULL, method TEXT NOT NULL, message TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (key, hour))")]);
await env.DB.prepare("INSERT INTO errors VALUES ('a', ?, '/api/work', 'POST', 'x', 1), ('b', ?, '/api/docs', 'POST', 'y', 1), ('c', ?, '/api/old', 'GET', 'z', 5)")
  .bind(hourOf(days(sun, 4)), hourOf(days(sun, 2)), hourOf(days(sun, 10))).run();
await watch(env, sun, well); await watch(env, mins(sun, 5), well);
assert.equal(told.length, 5);
assert.equal(told[4], "✅ الموقع هذا الأسبوع\nتوقّف مرتين، مجموعها ساعتين و40 دقيقة.\nأخطاء السيرفر: 2، آخرها 4 ديسمبر.\nآخر نسخة احتياطية: قبل يومين.\nالنسخة: b1dcb89");
// a week later: the old outages and errors have left the count, and that Sunday's daily check also finds the backup late
await watch(env, at("2026-12-13T07:00:00Z"), well);
assert.equal(told.length, 7); assert.ok(told[5].startsWith("🗄 النسخة الاحتياطية متأخرة\nآخر نسخة أسبوعية صُنعت قبل 9 أيام (4 ديسمبر)."), told[5]);
assert.equal(told[6], "✅ الموقع هذا الأسبوع\nلم يتوقّف.\nأخطاء السيرفر: لا شيء.\nآخر نسخة احتياطية: قبل 9 أيام.\nالنسخة: b1dcb89");

// the health check in words
site = () => new Response("", { status: 522 }); assert.deepEqual(await health(), { ok: false, why: "خطأ 522 (تعذّر الوصول إلى الخادم)" });
site = () => Response.json({ ok: true, kv: true, db: false, commit: "b1dcb89" }); assert.equal((await health()).why, "التخزين لا يجيب (D1)");
site = () => Response.json({ ok: true, kv: true, db: true, commit: "b1dcb89" }); assert.deepEqual(await health(), { ok: true, commit: "b1dcb89" });
site = () => { throw Object.assign(new Error("timed out"), { name: "TimeoutError" }); }; assert.equal((await health()).why, "لم يُجب خلال 10 ثوانٍ");

console.log("guard: ok");
