// Guards the Eyeblink Digital agreements (7 Dec). Run: node dev/test-docs.mjs  (no dependencies)
// 1) /api/docs keeps a digital agreement's kind, schedule, warranty and testing days, and refuses a schedule that is not 100%
// 2) a video agreement is stored as before: none of the digital fields, whatever the browser sends
// 3) the client's page: a digital agreement shows its title, the studio line, its schedule and four facts; a video one is unchanged
import assert from "node:assert/strict";
const docs = await import("../functions/api/docs.js");
const pageMod = await import("../functions/d/[[path]].js");

const kv = new Map();
const env = { EB: { get: async k => kv.get(k) ?? null, put: async (k, v) => kv.set(k, String(v)), delete: async k => kv.delete(k) } };
globalThis.fetch = async () => new Response("{}");
const hex = c => c.repeat(48);
kv.set("asess:" + hex("c"), "1"); const admin = "eb_a=" + hex("c");
const order = { key: "order:t1:EB-TEST1", code: "EB-TEST1", status: "confirmed", name: "عميل", email: "c@example.test", package: "d-store", lang: "ar", history: [] };
kv.set(order.key, JSON.stringify(order));
const post = async body => { const res = await docs.onRequestPost({ request: new Request("https://x/api/docs", { method: "POST", body: JSON.stringify(body), headers: { cookie: admin, "cf-connecting-ip": "1.1.1.1" } }), env, waitUntil() {} });
  return { status: res.status, j: await res.json() }; };
const base = { lang: "ar", title: "متجر لمسة", client: { name: "لمسة للعطور" }, items: [{ name: "متجر إلكتروني", qty: 1, unit: 6000 }], cur: "$", clauses: [{ h: "موضوع الاتفاقية", p: "نص" }] };
const schedule = [{ h: "عند توقيع الاتفاقية", pct: 35 }, { h: "عند اعتماد التصميم", pct: 33 }, { h: "قبل الإطلاق وتسليم الحسابات", pct: 32 }];

// 1
const ok = await post({ action: "issue", key: order.key, type: "agreement", doc: { ...base, dkind: "store", schedule, warranty: 60, testDays: 7 } });
assert.equal(ok.status, 200, JSON.stringify(ok.j));
const stored = JSON.parse(kv.get("doc:" + ok.j.doc.token));
assert.equal(stored.body.dkind, "store");
assert.deepEqual(stored.body.schedule, schedule);
assert.equal(stored.body.warranty, 60); assert.equal(stored.body.testDays, 7);
const off = await post({ action: "issue", key: order.key, type: "agreement", doc: { ...base, dkind: "store", schedule: [{ h: "عند التوقيع", pct: 50 }, { h: "قبل الإطلاق", pct: 40 }] } });
assert.equal(off.status, 400); assert.equal(off.j.error, "schedule", "a schedule of 90% is refused");
const nameless = await post({ action: "issue", key: order.key, type: "agreement", doc: { ...base, dkind: "app", schedule: [{ h: "", pct: 50 }, { h: "قبل الإطلاق", pct: 50 }] } });
assert.equal(nameless.j.error, "schedule", "a stage without a name does not count");

// 2
for (const dkind of [undefined, "xx"]) {
  const v = await post({ action: "issue", key: order.key, type: "agreement", doc: { ...base, dkind, schedule, warranty: 60, testDays: 7 } });
  assert.equal(v.status, 200);
  const b = JSON.parse(kv.get("doc:" + v.j.doc.token)).body;
  for (const f of ["dkind", "schedule", "warranty", "testDays"]) assert.equal(f in b, false, f + " stays out of a video agreement");
}
const quote = await post({ action: "issue", key: order.key, type: "quote", doc: { ...base, dkind: "store", schedule } });
assert.equal("dkind" in JSON.parse(kv.get("doc:" + quote.j.doc.token)).body, false, "a quote has no kind");

// 3
const render = async token => (await pageMod.onRequestGet({ env, params: { path: [token] } })).text();
const dg = await render(ok.j.doc.token);
for (const s of ["اتفاقية تصميم وتطوير", "Design &amp; Development Agreement", "Eyeblink Digital · المواقع والتطبيقات والمنصات", "جدول الدفعات", "35%", "$2,100", "$1,980", "$1,920", "على 3 مراحل", "60 يوماً", 'class="facts f4"'])
  assert.ok(dg.includes(s), "the digital page shows " + s);
assert.ok(!dg.includes("اتفاقية تقديم خدمات"), "not the video title");
const vtok = [...kv.keys()].filter(k => k.startsWith("doc:")).map(k => JSON.parse(kv.get(k))).find(d => d.type === "agreement" && !d.body.dkind).token;
const vid = await render(vtok);
for (const s of ["اتفاقية تقديم خدمات", "مونتاج · موشن غرافيك · أفلام", 'class="facts"', "جولات التعديل"]) assert.ok(vid.includes(s), "the video page keeps " + s);
for (const s of ["جدول الدفعات", "facts f4", "Eyeblink Digital"]) assert.ok(!vid.includes(s), "the video page has no " + s);
const en = JSON.parse(kv.get("doc:" + ok.j.doc.token)); en.lang = "en"; en.body.lang = "en"; kv.set("doc:" + "e".repeat(32), JSON.stringify({ ...en, token: "e".repeat(32) }));
const enPage = await render("e".repeat(32));
for (const s of ["Design &amp; Development Agreement", "Payment schedule", "In 3 stages", "60 days", "Websites, apps and platforms"]) assert.ok(enPage.includes(s), "the English page shows " + s);
console.log("docs: digital agreements ok");
