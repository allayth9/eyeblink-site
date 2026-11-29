// Guards backup encryption: the site seals a backup with the public key only; it opens with the passphrase or the recovery key
// (in the browser), and with nothing else. Turning it on needs the panel password and happens once.
// Run: node dev/test-backup-enc.mjs  (no dependencies)
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const src = readFileSync(new URL("../admin/js/12-settings.js", import.meta.url), "utf8");
const BKC = new Function(src.slice(src.indexOf("function bkCrypt(){"), src.indexOf("/* bkCrypt:end */")) + "\nreturn bkCrypt();")();
const { seal, onRequestGet, onRequestPost } = await import("../functions/api/backup.js");
const enc = s => new TextEncoder().encode(s), dec = b => new TextDecoder().decode(b);

// the browser's key pair, and a sealed file the browser opens
const pass = "night-horizon-٢٠٢٦ cut", K = await BKC.make(pass);
assert.match(K.recovery, /^EB(-[A-HJ-NP-Z2-9]{4}){12}$/, "the recovery key is 12 groups of 4");
assert.ok(!JSON.stringify({ priv: K.priv, rec: K.rec }).includes(pass), "the passphrase is not stored");
const body = JSON.stringify({ kind: "eyeblink-backup", kv: { "user:a@b.co": { name: "عميل" } } });
const sealed = await seal(enc(body), K.pub);
assert.equal(dec(sealed.slice(0, 6)), "EBBK1\n");
assert.ok(!dec(sealed).includes("a@b.co"), "nothing readable in the sealed file");
assert.equal(dec(await BKC.open(sealed, await BKC.unlock(K, pass))), body, "the passphrase opens it");
const loose = K.recovery.toLowerCase().replace(/-/g, " ");
assert.equal(dec(await BKC.open(sealed, await BKC.unlock(K, loose))), body, "the recovery key opens it (case and dashes do not matter)");
await assert.rejects(BKC.unlock(K, "night-horizon-2026 cut"), "a wrong passphrase opens nothing");
await assert.rejects(BKC.unlock(K, "EB-" + "AAAA-".repeat(11) + "AAAA"), "a wrong recovery key opens nothing");
const bent = sealed.slice(); bent[bent.length - 5] ^= 1;
await assert.rejects(BKC.open(bent, await BKC.unlock(K, pass)), "a changed file is refused");
await assert.rejects(BKC.open(enc('{"kind":"eyeblink-backup"}'), await BKC.unlock(K, pass)), "a plain file is not taken for a sealed one");

// the server: once only, the panel password, then downloads and snapshots are sealed
const kv = new Map([["content", JSON.stringify({ hero: {}, services: [] })], ["user:a@b.co", JSON.stringify({ name: "A" })]]);
const r2 = new Map([["backups/2026-11-23T10-00-00.json", { body: enc(body), up: "2026-11-23T10:00:00Z" }]]);
const env = { ADMIN_PASSWORD: "panel-pass",
  EB: { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, String(v)); },
    list: async ({ prefix }) => ({ keys: [...kv.keys()].filter(k => k.startsWith(prefix || "")).map(name => ({ name })), list_complete: true }) },
  R2: { put: async (k, v) => { r2.set(k, { body: typeof v === "string" ? enc(v) : v, up: new Date().toISOString() }); }, delete: async k => { r2.delete(k); },
    get: async k => r2.has(k) ? { body: r2.get(k).body, arrayBuffer: async () => r2.get(k).body } : null,
    list: async ({ prefix = "" } = {}) => ({ objects: [...r2.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key, size: r2.get(key).body.length, uploaded: r2.get(key).up })), truncated: false }) } };
const req = (method, path, d, pw = "panel-pass") => new Request("https://x/api/backup" + path, { method, headers: { authorization: "Bearer " + pw, "content-type": "application/json" }, body: d ? JSON.stringify(d) : undefined });
const post = async (d, pw) => { const r = await onRequestPost({ request: req("POST", "", d, pw), env }); return [r.status, await r.json()]; };
const setup = { encSetup: { pub: K.pub, priv: K.priv, rec: K.rec } };

assert.equal((await post(setup, "wrong"))[0], 401, "no panel session, no setup");
assert.deepEqual(await post({ ...setup, password: "nope" }), [403, { ok: false, error: "password" }], "the panel password is checked again");
assert.equal((await post({ encSetup: { ...setup.encSetup, pub: "AAAA".repeat(100) }, password: "panel-pass" }))[0], 400, "a key that is not a public key is refused");
const [st, on] = await post({ ...setup, password: "panel-pass" });
assert.equal(st, 200); assert.deepEqual(on.plain, ["backups/2026-11-23T10-00-00.json"], "the snapshots made before are listed for sealing");
assert.equal((await post({ ...setup, password: "panel-pass" }))[0], 409, "a second setup (another key) is refused");

assert.deepEqual((await post({ encryptSnap: on.plain[0] }))[1], { ok: true, key: "backups/2026-11-23T10-00-00.ebk" });
assert.ok(!r2.has(on.plain[0]), "the plain snapshot is gone");
assert.equal(dec(await BKC.open(r2.get("backups/2026-11-23T10-00-00.ebk").body, await BKC.unlock(K, pass))), body, "the sealed snapshot opens");
assert.equal((await post({ encryptSnap: "backups/../content" }))[0], 400, "only snapshot names");

assert.equal((await post({ snapshot: 1 }))[0], 200);
const made = [...r2.keys()].filter(k => k !== "backups/2026-11-23T10-00-00.ebk");
assert.equal(made.length, 1); assert.match(made[0], /^backups\/[\dT-]+\.ebk$/, "a new snapshot is sealed");
assert.equal(JSON.parse(dec(await BKC.open(r2.get(made[0]).body, await BKC.unlock(K, pass)))).kind, "eyeblink-backup");

const full = await onRequestGet({ request: req("GET", ""), env });
assert.match(full.headers.get("content-disposition"), /\.ebk"$/, "the full download is sealed");
assert.equal(JSON.parse(dec(await BKC.open(new Uint8Array(await full.arrayBuffer()), await BKC.unlock(K, pass)))).kv["user:a@b.co"].name, "A");
assert.ok(!("bk:enc" in JSON.parse(dec(await BKC.open(new Uint8Array(await (await onRequestGet({ request: req("GET", ""), env })).arrayBuffer()), await BKC.unlock(K, pass)))).kv), "the key record is not in the backup");

const list = await (await onRequestGet({ request: req("GET", "?list=1"), env })).json();
assert.ok(list.enc && list.snaps.every(s => s.sealed), "the list says encryption is on and every snapshot is sealed");
assert.equal(list.snaps.at(-1).at, "2026-11-23T10:00:00Z", "a re-sealed snapshot keeps the moment it was made");
const keyRec = await (await onRequestGet({ request: req("GET", "?enc=1"), env })).json();
assert.ok(keyRec.priv && keyRec.rec && !("pub" in keyRec), "the panel gets the locked private key to open in the browser");
assert.equal((await onRequestGet({ request: req("GET", "?enc=1", null, "wrong"), env })).status, 401, "and nobody else");
console.log("backup encryption: ok");
