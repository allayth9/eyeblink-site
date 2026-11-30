import { isAdmin, adminPwOk, json, bodyOf, secLog, limited } from "../_lib/shared.js";
// The studio's backup (panel only).
// GET  /api/backup                → the full backup as a file: site content, private settings, requests, clients and their
//                                   workspaces, tasks and deliveries, invoices, quotes and agreements, the team and its fees.
//                                   Never in it: passwords, sessions, sign-in codes, invite links, or the media files themselves
//                                   (their names are listed; the files stay in KV and R2).
// GET  /api/backup?list=1         → the weekly snapshots on our storage (R2) and the content versions kept at each publish
// GET  /api/backup?snap=<key>     → one stored snapshot, as a file
// POST /api/backup {snapshot:1}   → store a snapshot on R2 now (the panel does this by itself once a week); the last 8 are kept
// POST /api/backup {restore:"backup:<ts>"} → put a content version back on the site (the current one is kept as a version first)
// Encryption (KV bk:enc, set once from the panel): the browser makes the key pair; the server keeps the public half and the
// private half locked by the owner's passphrase (and again by the recovery key). From then on every full backup, download or
// snapshot, is sealed here and opens only in the browser. The site can lock backups but never open them.
// GET  /api/backup?enc=1          → the locked private key, so the panel can open a backup in the browser
// POST /api/backup {encSetup:{pub,priv,rec}, password} → turn encryption on (the panel password again; once only)
// POST /api/backup {encryptSnap:"backups/….json"}      → seal one snapshot made before encryption (the panel goes through them)
const SKIP = /^(bk:|sess:|asess:|tsess:|code:|reset:|invite:|tglink:|auth:|adev:|a2t:|a2c:|a2s:|fail:|backup:|csp:|sweep:|rl:|lim:|file:|media:)/;
const BINARY = /^(file:|media:)/;
const SECRET = /^(hash|salt|sv|pw|pass|password|token|secret|tmp\w*|temp\w*)$/i;
const NO_TABLES = /^(sqlite_|_cf_|d1_)|^(view_hits|like_hits|interest|push_subs|tg_links|security_log|limits|csp)$/;   // logs and counters, not business data
const KEEP = 8, PURGE_DAYS = 56;   // weekly snapshots kept; a deleted client's safety copy (backups/purge/…) lives 8 weeks
const weekly = o => /^backups\/[^/]+\.(json|ebk)$/.test(o.key);   // the snapshots themselves, never the purge copies under backups/purge/

// the moment a snapshot was made, from its name (backups/2026-11-30T10-20-30.json): a sealed copy keeps the original moment
const madeAt = k => k.slice(8, 27).replace(/T(\d\d)-(\d\d)-(\d\d)$/, "T$1:$2:$3") + "Z";
const byNewest = (a, b) => b.key.slice(8).localeCompare(a.key.slice(8));
// Sealed file: "EBBK1\n" · 2 bytes: length of the wrapped key · the AES-256-GCM key wrapped by RSA-OAEP (SHA-256) · 12-byte IV · ciphertext
const MAGIC = new TextEncoder().encode("EBBK1\n");
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function seal(bytes, pub) {
  const rsa = await crypto.subtle.importKey("spki", unb64(pub), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["wrapKey"]);
  const aes = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const wrapped = new Uint8Array(await crypto.subtle.wrapKey("raw", aes, rsa, { name: "RSA-OAEP" }));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, bytes));
  const n = wrapped.length, out = new Uint8Array(8 + n + 12 + ct.length);
  out.set(MAGIC); out[6] = n >> 8; out[7] = n & 255; out.set(wrapped, 8); out.set(iv, 8 + n); out.set(ct, 20 + n);
  return out;
}
async function encKey(env) { try { return JSON.parse((await env.EB.get("bk:enc")) || "null"); } catch { return null; } }
const locked = o => !!o && typeof o === "object" && [o.salt, o.iv, o.data].every(x => typeof x === "string" && x.length < 8000) && Number.isInteger(o.iter) && o.iter >= 100000;

function strip(v) {
  if (Array.isArray(v)) return v.map(strip);
  if (v && typeof v === "object") { const o = {}; for (const [k, x] of Object.entries(v)) if (!SECRET.test(k)) o[k] = strip(x); return o; }
  return v;
}
async function kvKeys(env, prefix) {
  const out = []; let cursor;
  do { const r = await env.EB.list({ prefix, cursor }); out.push(...r.keys); cursor = r.list_complete ? null : r.cursor; } while (cursor);
  return out;
}
async function build(env) {
  const keys = await kvKeys(env, ""), kv = {}, media = [];
  for (const k of keys) {
    if (BINARY.test(k.name)) { media.push({ key: k.name, ...(k.metadata || {}) }); continue; }
    if (SKIP.test(k.name)) continue;
    const raw = await env.EB.get(k.name); if (raw == null) continue;
    let v = raw; try { v = JSON.parse(raw); } catch {}
    kv[k.name] = strip(v);
  }
  const d1 = {};
  if (env.DB) try {
    const tabs = ((await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()).results || []).map(r => r.name).filter(n => !NO_TABLES.test(n));
    for (const t of tabs) d1[t] = strip((((await env.DB.prepare(`SELECT * FROM "${t.replace(/"/g, "")}"`).all()).results) || []).filter(r => !(t === "meta" && r.k === "vapid")));   // the push signing key stays out
  } catch (e) { d1._error = String(e && e.message || e).slice(0, 200); }
  const r2 = [];
  if (env.R2) try { let cursor; do { const l = await env.R2.list({ cursor, limit: 1000 }); for (const o of l.objects) if (!o.key.startsWith("backups/")) r2.push({ key: o.key, size: o.size }); cursor = l.truncated ? l.cursor : null; } while (cursor); } catch {}
  return { kind: "eyeblink-backup", version: 1, made: new Date().toISOString(), kv, d1, files: { kv: media, r2 } };
}
const stamp = () => new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const download = (body, name) => new Response(body, { headers: { "content-type": name.endsWith(".ebk") ? "application/octet-stream" : "application/json; charset=utf-8", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" } });

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ ok: false }, 401);
  const q = new URL(request.url).searchParams;
  if (q.get("list") === "1") {
    const snaps = [];
    if (env.R2) try { const l = await env.R2.list({ prefix: "backups/" }); for (const o of l.objects) if (weekly(o)) snaps.push({ key: o.key, size: o.size, at: madeAt(o.key), sealed: o.key.endsWith(".ebk") }); } catch {}
    snaps.sort(byNewest);
    const versions = (await kvKeys(env, "backup:")).map(k => ({ key: k.name, at: new Date(+k.name.slice(7)).toISOString() })).sort((a, b) => b.key.localeCompare(a.key));
    const k = await encKey(env);
    return json({ ok: true, r2: !!env.R2, enc: k ? { since: k.since } : null, snaps, versions }, 200, { "cache-control": "no-store" });
  }
  if (q.get("enc") === "1") { const k = await encKey(env); return k ? json({ ok: true, priv: k.priv, rec: k.rec }, 200, { "cache-control": "no-store" }) : json({ ok: false }, 404); }
  const snap = q.get("snap");
  if (snap) {
    if (!env.R2 || !/^backups\/[\w.-]+\.(json|ebk)$/.test(snap)) return json({ ok: false }, 404);
    const o = await env.R2.get(snap); if (!o) return json({ ok: false }, 404);
    await secLog(env, request, "backup", { snap: snap.slice(8, 40) });
    return download(o.body, snap.slice(8));
  }
  await secLog(env, request, "backup", { full: true });
  const k = await encKey(env), body = JSON.stringify(await build(env)), name = "eyeblink-backup-" + stamp();
  return k ? download(await seal(new TextEncoder().encode(body), k.pub), name + ".ebk") : download(body, name + ".json");
}

// one snapshot on R2 (sealed when encryption is on); the last KEEP are kept, and purge copies older than PURGE_DAYS go
async function snapshot(env) {
  const k = await encKey(env), plain = JSON.stringify(await build(env)), key = "backups/" + stamp() + (k ? ".ebk" : ".json");
  const body = k ? await seal(new TextEncoder().encode(plain), k.pub) : plain;
  await env.R2.put(key, body, { httpMetadata: { contentType: k ? "application/octet-stream" : "application/json" } });
  const l = await env.R2.list({ prefix: "backups/" }), old = l.objects.filter(weekly).sort(byNewest).slice(KEEP);
  for (const o of old) await env.R2.delete(o.key);
  const p = await env.R2.list({ prefix: "backups/purge/" }), cut = Date.now() - PURGE_DAYS * 864e5;
  for (const o of p.objects) if (new Date(o.uploaded).getTime() < cut) await env.R2.delete(o.key);
  return { key, size: body.length };
}
// the weekly snapshot, made on time (api/tick.js, every 5 minutes) rather than only when the panel is opened: when the
// newest one is a week old. Tried at most once a day, so a snapshot that keeps failing is not retried every 5 minutes.
export async function snapshotIfDue(env) {
  if (!env.R2) return null;
  const newest = (await env.R2.list({ prefix: "backups/" })).objects.filter(weekly).sort(byNewest)[0];
  if (newest && Date.now() - Date.parse(madeAt(newest.key)) < 7 * 864e5) return null;
  if (await limited(env, "snap:auto", 1, 86400)) return null;
  return snapshot(env);
}

export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ ok: false }, 401);
  const d = await bodyOf(request) || {};
  if (d.snapshot) {
    if (!env.R2) return json({ ok: false, error: "r2" }, 400);
    return json({ ok: true, ...(await snapshot(env)) });
  }
  if (d.encSetup) {
    const e = d.encSetup;
    if (await encKey(env)) return json({ ok: false, error: "exists" }, 409);   // once only: a stolen session can never swap in its own key
    if (typeof e.pub !== "string" || e.pub.length < 300 || e.pub.length > 1200 || !locked(e.priv) || !locked(e.rec)) return json({ ok: false, error: "invalid" }, 400);
    try { await crypto.subtle.importKey("spki", unb64(e.pub), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["wrapKey"]); } catch { return json({ ok: false, error: "invalid" }, 400); }
    if (!(await adminPwOk(request, env, String(d.password || "")))) return json({ ok: false, error: "password" }, 403);
    await env.EB.put("bk:enc", JSON.stringify({ v: 1, pub: e.pub, priv: e.priv, rec: e.rec, since: new Date().toISOString() }));
    await secLog(env, request, "backup", { key: true });
    const plain = [];
    if (env.R2) try { const l = await env.R2.list({ prefix: "backups/" }); for (const o of l.objects) if (/^backups\/[^/]+\.json$/.test(o.key)) plain.push(o.key); } catch {}
    return json({ ok: true, plain });
  }
  if (typeof d.encryptSnap === "string") {
    const k = await encKey(env), src = d.encryptSnap;
    if (!k || !env.R2 || !/^backups\/[\w.-]+\.json$/.test(src)) return json({ ok: false }, 400);
    const o = await env.R2.get(src); if (!o) return json({ ok: true, gone: true });
    const dst = src.replace(/\.json$/, ".ebk");
    await env.R2.put(dst, await seal(new Uint8Array(await o.arrayBuffer()), k.pub), { httpMetadata: { contentType: "application/octet-stream" } });
    await env.R2.delete(src);
    return json({ ok: true, key: dst });
  }
  if (typeof d.restore === "string" && /^backup:\d{10,}$/.test(d.restore)) {
    const v = await env.EB.get(d.restore); if (!v) return json({ ok: false, error: "gone" }, 404);
    let ok = false; try { const c = JSON.parse(v); ok = !!(c && Array.isArray(c.services) && c.hero); } catch {}
    if (!ok) return json({ ok: false, error: "invalid" }, 400);
    const cur = await env.EB.get("content");
    if (cur) await env.EB.put("backup:" + Date.now(), cur, { expirationTtl: 60 * 60 * 24 * 30 });
    await env.EB.put("content", v);
    return json({ ok: true });
  }
  return json({ ok: false }, 400);
}
