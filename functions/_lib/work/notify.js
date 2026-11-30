// Telling people: what a client receives (in the workspace, by e-mail, WhatsApp, Web Push and Telegram, each by their
// own choices), what the studio and the team receive, and the log of every send.
// (Part of /api/work: see core.js for the order of the parts.)
import { json, SITE, h, sendMail, telegram, greet, mail, notifyStudio, fmt, later, accountMail } from "../shared.js";
import { db } from "../db.js";
import { now, clip, excerpt, act, userOf, ST_LABEL, fmtDate } from "./core.js";
import { billTicket, invoiceArgs } from "./billing.js";
import { reportCard, periodCard } from "./reports.js";
// client notes on their way to a team member: anything that reaches the client (e-mail, phone, handle, social or chat link) is cut out
const SCRUB = [/[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/gi, /https?:\/\/(?:www\.)?(?:wa\.me|api\.whatsapp\.com|t\.me|telegram\.me|instagram\.com|facebook\.com|fb\.com|m\.me|linkedin\.com|tiktok\.com|snapchat\.com|x\.com|twitter\.com|threads\.net)\S*/gi,
  /(?:^|(?<=\s))@[A-Za-z0-9_.]{3,}/g, /(?:\+|00)?\d[\d\s\-().]{6,}\d/g];
function scrubContact(s){ let cut = 0, out = String(s || ""); for (const re of SCRUB) out = out.replace(re, m => { if (/^\d{1,2}:\d{2}$/.test(m.trim()) || m.replace(/\D/g, "").length < 8 && !/@|https?:/.test(m)) return m; cut++; return "[محذوف]"; }); return { text: out, cut }; }
export async function forwardToTeam(env, t, label, points, note){
  const keys = []; let cursor; do { const r = await env.EB.list({ prefix: "ttask:", cursor }); keys.push(...r.keys.map(k => k.name)); cursor = r.list_complete ? null : r.cursor; } while (cursor);
  const KN = { edit: "تعديل", ask: "سؤال", note: "ملاحظة", love: "أعجبني" }, at = new Date().toISOString(); let cut = 0;
  const lines = points.map((p, i) => { const s = scrubContact(p.text); cut += s.cut; return (i + 1) + ". " + (p.t ? "[" + p.t + "] " : "") + (KN[p.kind] ? KN[p.kind] + ": " : "") + s.text; });
  const n = note ? scrubContact(note) : null; if (n) cut += n.cut;
  const text = "ملاحظات العميل على " + label + ":\n" + lines.join("\n") + (n && n.text ? "\n\n" + n.text : "");
  let sent = 0;
  for (const k of keys) { const v = await env.EB.get(k); if (!v) continue; const x = JSON.parse(v); if (x.workTask !== t.ref || x.status === "declined") continue;
    (x.comments ||= []).push({ from: "studio", text, at, client: true }); x.status = "changes"; (x.log ||= []).push({ at, what: "client_changes", label }); x.updatedAt = at;
    await env.EB.put(k, JSON.stringify(x)); sent++;
    const m = await env.EB.get("member:" + x.member); const mm = m && JSON.parse(m);
    if (mm && mm.status === "active") await sendMail(env, mm.email, (mm.lang === "en" ? "Changes requested: " : "تعديلات مطلوبة: ") + x.title,
      mail(mm.lang === "en" ? "en" : "ar", mm.lang === "en" ? "The client asked for changes" : "طلب العميل تعديلات", `<p style="margin:0;white-space:pre-wrap">${h(text)}</p>`, mm.lang === "en" ? "Open the task" : "افتح المهمة", SITE + "/team/", null)); }
  // the studio hears when something was taken out, so it can check the original
  if (sent && cut) await telegram(env, "🛡️ حذفت " + cut + " من معلومات التواصل من ملاحظات العميل على " + t.ref + " قبل ما توصل لعضو الفريق. راجع الأصل باللوحة: " + SITE + "/admin/#tasks/" + t.ref);
  return sent;
}
export function invoiceMail(env, x, kind, ctx){ const a = invoiceArgs(x, kind); return tellAdmin(ctx, env, a.t, kind, a.extra); }

// ==== client notifications (phase 5): one event → in-app + e-mail + WhatsApp, by the client's preferences ====
export const CAT = { accept:"tasks", reject:"tasks", progress:"tasks", status:"tasks", date:"tasks", dateNo:"tasks", completed:"tasks", info:"requests", deliver:"deliveries", comment:"comments", project:"projects", file:"projects",
  invoice:"billing", invoicePaid:"billing", invoiceDue:"billing", recurring:"tasks", report:"projects", added:"tasks",
  invoiceSoon:"billing", invoiceFollow:"billing", reviewWaiting:"deliveries", infoWaiting:"requests", periodReport:"projects", extras:"requests" };
export const CATS = ["tasks","requests","deliveries","comments","projects","billing"];
// the picture that goes with a WhatsApp message (drawn by the panel): an amount for invoices, otherwise the message's title, with two facts under it
export function waCard(kind, t, extra, subject, line, en){
  const cat = CAT[kind] || "tasks", x = extra.inv, dd = v => v ? new Date(String(v).slice(0, 10) + "T12:00:00Z").toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { day: "numeric", month: "long" }) : "";
  const label = { billing: "INVOICE", deliveries: "DELIVERY", tasks: kind === "added" ? "NEW TASK" : "TASK", requests: "REQUEST", comments: "MESSAGE", projects: /report/i.test(kind) ? "REPORT" : "PROJECT" }[cat] || "UPDATE";
  if (x) { const st = x.state || x.status, paid = st === "paid", last = x.payments.length ? x.payments[x.payments.length - 1] : null;
    return { label, big: fmt(paid ? x.total : x.balance, x.currency), sub: (en ? "Invoice " : "فاتورة ") + x.no + (x.title ? " · " + x.title : ""),
      pill: paid ? [en ? "Paid in full · thank you" : "مدفوعة بالكامل · شكراً لك", "ok"] : [en ? "Amount due" : "المبلغ المستحق", "wait"],
      meta: paid && last ? [[en ? "Paid on" : "تاريخ الدفع", dd(last.date)], [en ? "Method" : "الطريقة", last.method || "—"]] : [[en ? "Issued" : "تاريخ الإصدار", dd(x.issue_date)], [en ? "Due by" : "الاستحقاق", dd(x.due_date) || "—"]] }; }
  if (!subject) return null;
  const meta = []; if (t.confirmed_date) meta.push([en ? "Delivery" : "موعد التسليم", dd(t.confirmed_date)]); if (t.ref) meta.push([en ? "Task" : "المهمة", t.ref]);
  const end = s => s.replace(/\s*\.$/, "");   // a design carries no full stop at the end of a line
  return { label, title: end(subject.replace(/ · T-[A-Z0-9]+$/, "")), sub: end(String(line || "").replace(/\s+/g, " ").trim().slice(0, 150)),
    pill: kind === "deliver" ? [en ? "Awaiting your review" : "بانتظار ملاحظاتك", "wait"] : kind === "completed" ? [en ? "Completed" : "اكتملت", "ok"] : null, meta: meta.slice(0, 2) }; }
export const ESSENTIAL = ["deliveries","billing"];   // e-mail for these cannot be switched off
const WA_DEFAULT = { tasks:true, requests:true, deliveries:true, comments:false, projects:false, billing:true };
export const CONSENT_V = "wa-v1";
const BACKOFF = [5, 30, 120];   // minutes between retries
const nextTry = n => n > BACKOFF.length ? null : new Date(Date.now() + BACKOFF[n - 1] * 60000).toISOString();
const oneLine = (t, n) => String(t || "").replace(/[\r\n\t]+/g, " · ").replace(/ {2,}/g, " ").trim().slice(0, n);
export const normPhone = p => { const x = String(p || "").replace(/[\s\-().]/g, "").replace(/^00/, "+"); return /^\+?[1-9]\d{7,14}$/.test(x) ? x.replace(/^\+/, "") : null; };
export async function prefsOf(D, email){
  const r = await D.prepare("SELECT * FROM notify_prefs WHERE email=?").bind(email).first(); let ec = {}, wc = {}, pc = {}, tc = {};
  try { ec = JSON.parse((r && r.email_cats) || "{}"); } catch {} try { wc = JSON.parse((r && r.wa_cats) || "{}"); } catch {}
  try { pc = JSON.parse((r && r.push_cats) || "{}"); } catch {} try { tc = JSON.parse((r && r.tg_cats) || "{}"); } catch {}
  return { essential: ESSENTIAL, email_cats: Object.fromEntries(CATS.map(c => [c, ESSENTIAL.includes(c) || ec[c] !== false])), push_cats: Object.fromEntries(CATS.map(c => [c, pc[c] !== false])), tg_cats: Object.fromEntries(CATS.map(c => [c, tc[c] !== false])), wa_cats: Object.fromEntries(CATS.map(c => [c, c in wc ? !!wc[c] : WA_DEFAULT[c]])),
    wa_phone: (r && r.wa_phone) || "", wa_consent_at: (r && r.wa_consent_at) || null, wa_withdrawn_at: (r && r.wa_withdrawn_at) || null,
    consent: !!(r && r.wa_phone && r.wa_consent_at && !r.wa_withdrawn_at) };
}
export async function waConfig(env){ let c = {}; try { c = JSON.parse(await env.EB.get("wa:config") || "{}"); } catch {}
  return { enabled: !!c.enabled, template: c.template || "eyeblink_update", langAr: c.langAr || "ar", langEn: c.langEn || "en", button: c.button !== false, version: /^v\d{2}\.0$/.test(c.version || "") ? c.version : "v25.0" }; }
export const waReady = (env, cfg) => !!(cfg.enabled && env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_ID);
// ==== notifications outside the site (phase 10) ====
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const ub64 = s => { s = String(s || "").replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
const cat8 = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const utf8 = t => new TextEncoder().encode(t);
// the site's own VAPID key pair: made once, kept in D1 (no setup needed)
export async function vapid(D){
  const row = await D.prepare("SELECT v FROM meta WHERE k='vapid'").first();
  if (row) { const v = JSON.parse(row.v); return { pub: v.pub, key: await crypto.subtle.importKey("jwk", v.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]) }; }
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = b64u(await crypto.subtle.exportKey("raw", kp.publicKey)), jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  await D.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('vapid', ?)").bind(JSON.stringify({ pub, jwk })).run();
  return vapid(D);
}
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com|push\.microsoft\.com)$/i;
export function okEndpoint(e){ try { const u = new URL(e); return u.protocol === "https:" && PUSH_HOSTS.test(u.hostname); } catch { return false; } }
async function hkdf(salt, ikm, info, len){ const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8)); }
export async function pushSend(D, sub, payload){
  const V = await vapid(D), ua = ub64(sub.p256dh), auth = ub64(sub.auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat8(utf8("WebPush: info\0"), ua, asPub), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, utf8("Content-Encoding: aes128gcm\0"), 16), nonce = await hkdf(salt, ikm, utf8("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat8(utf8(JSON.stringify(payload)), new Uint8Array([2]))));
  const head = new Uint8Array(21); head.set(salt, 0); new DataView(head.buffer).setUint32(16, 4096); head[20] = 65;
  const ep = new URL(sub.endpoint), jh = b64u(utf8(JSON.stringify({ typ: "JWT", alg: "ES256" }))), jc = b64u(utf8(JSON.stringify({ aud: ep.origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:info@eyeblinkstudio.com" })));
  const sig = b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, V.key, utf8(jh + "." + jc)));
  const r = await fetch(sub.endpoint, { method: "POST", headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "normal",
    Authorization: `vapid t=${jh}.${jc}.${sig}, k=${V.pub}` }, body: cat8(head, asPub, ct) }).catch(e => ({ ok: false, status: 0, _e: String(e) }));
  if (r.status === 404 || r.status === 410) { await D.prepare("DELETE FROM push_subs WHERE id=?").bind(sub.id).run(); return { ok: false, gone: true, error: "expired" }; }
  if (r.ok) { await D.prepare("UPDATE push_subs SET last_ok_at=? WHERE id=?").bind(now(), sub.id).run(); return { ok: true }; }
  return { ok: false, error: "push " + r.status, retry: r.status === 0 || r.status === 429 || r.status >= 500 };
}
export const tgTok = env => String(env.TELEGRAM_TOKEN || "").trim().replace(/^bot/i, "");
export async function tgApi(env, method, body){ const t = tgTok(env); if (!t) return { ok: false, description: "no token" };
  const r = await fetch(`https://api.telegram.org/bot${t}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) }).catch(() => null);
  return r ? r.json().catch(() => ({ ok: false })) : { ok: false, description: "network" }; }
export async function tgConf(env){ try { return JSON.parse(await env.EB.get("tg:clients") || "null"); } catch { return null; } }
export async function tgSend(env, chat, text, url, label){
  const r = await tgApi(env, "sendMessage", { chat_id: chat, text, disable_web_page_preview: true, ...(url ? { reply_markup: { inline_keyboard: [[{ text: label, url }]] } } : {}) });
  return r && r.ok ? { ok: true, id: r.result && String(r.result.message_id) } : { ok: false, error: (r && r.description) || "telegram", retry: !r || r.error_code === 429 || r.error_code >= 500 };
}
// what goes to the phone: the same one-line text as the WhatsApp template
export function shortText(lang, kind, data, L, max){ const f = WA_TXT[lang][kind]; if (!f) return "";
  return oneLine(f({ ...data, dateText: data.date ? fmtDate(data.date, lang) : "—", dueText: data.due ? fmtDate(data.due, lang) : "", statusText: L[data.status] || data.status || "" }), max || 400); }
export async function logSend(D, r){ if (!D) return; try {
  await D.prepare("INSERT INTO notify_log (at, channel, recipient, target, kind, status, attempts, error, next_try_at, provider_id, payload) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .bind(now(), r.channel, r.recipient, r.target || null, r.kind, r.status, r.attempts || 1, r.error || null, r.next || null, r.provider_id || null, r.payload ? JSON.stringify(r.payload) : null).run(); } catch {} }
// Resend, with a result we can log (sendMail above only says yes/no)
async function mailSend(env, to, subject, html){
  if (!env.RESEND_API_KEY) return { ok: false, skip: "e-mail not configured" };
  try { const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ from: env.MAIL_FROM || "Eyeblink Studio <info@eyeblinkstudio.com>", to: [to], subject, html }) });
    const j = await r.json().catch(() => ({})); if (r.ok) return { ok: true, id: j.id };
    return { ok: false, error: "HTTP " + r.status + (j.message ? ": " + String(j.message).slice(0, 160) : ""), retry: r.status === 429 || r.status >= 500 };
  } catch { return { ok: false, error: "network", retry: true }; }
}
// WhatsApp Cloud API (Meta, official): one approved utility template — body {{1}} name, {{2}} the update; URL button eyeblinkstudio.com/go/{{1}}
export async function waSend(env, cfg, to, lang, p){
  if (!env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_ID) return { ok: false, skip: "WhatsApp not configured" };
  const comps = [{ type: "body", parameters: [{ type: "text", text: p.name || "-" }, { type: "text", text: p.text || "-" }] }];
  if (cfg.button) comps.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: p.path || "w" }] });
  try { const r = await fetch("https://graph.facebook.com/" + cfg.version + "/" + env.WHATSAPP_PHONE_ID + "/messages", { method: "POST",
      headers: { authorization: "Bearer " + env.WHATSAPP_TOKEN, "content-type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, type: "template", template: { name: cfg.template, language: { code: lang === "en" ? cfg.langEn : cfg.langAr }, components: comps } }) });
    const j = await r.json().catch(() => ({})); if (r.ok && j.messages && j.messages[0]) return { ok: true, id: j.messages[0].id };
    const e = j.error || {}; return { ok: false, error: (e.code ? e.code + ": " : "HTTP " + r.status + ": ") + String(e.message || "").slice(0, 200), retry: r.status === 429 || r.status >= 500 || [130429, 131056, 131000, 2].includes(e.code) };
  } catch { return { ok: false, error: "network", retry: true }; }
}
// Arabic counts: «مهمة»، «مهمتين»، «3 مهام»، «11 مهمة» (and «مهمة جديدة»، «مهمتان جديدتان»… with fresh)
const arTasks = (n, fresh) => !(n > 1) ? (fresh ? "مهمة جديدة" : "مهمة") : n === 2 ? (fresh ? "مهمتان جديدتان" : "مهمتين") : n <= 10 ? n + (fresh ? " مهام جديدة" : " مهام") : n + (fresh ? " مهمة جديدة" : " مهمة");
const WA_TXT = {
  ar: { accept: d => `قُبلت مهمة «${d.title}»${d.w || ""} (${d.ref})، وموعد التسليم المؤكد ${d.dateText}.`, info: d => `نحتاج إلى بعض المعلومات منك لبدء مهمة «${d.title}»${d.w || ""} (${d.ref}).`,
        reject: d => `بخصوص مهمة «${d.title}»${d.w || ""} (${d.ref}): تعذّر تنفيذها كما طُلبت، والسبب موضّح في مساحة العمل.`, progress: d => `بدأنا تنفيذ «${d.title}»${d.w || ""} (${d.ref}).`,
        status: d => `أصبحت حالة «${d.title}»${d.w || ""} (${d.ref}): ${d.statusText}.`, date: d => `أصبح موعد تسليم «${d.title}»${d.w || ""} (${d.ref}) ${d.dateText}.`, dateNo: d => `بقي موعد تسليم «${d.title}»${d.w || ""} (${d.ref}) ${d.dateText}.`,
        completed: d => `اكتملت مهمة «${d.title}»${d.w || ""} (${d.ref}). شكراً لك!`, deliver: d => d.final ? `التسليم النهائي لـ«${d.title}»${d.w || ""} (${d.ref}) جاهز للمراجعة.` : `النسخة ${d.label} من «${d.title}»${d.w || ""} (${d.ref}) جاهزة للمراجعة.`,
        comment: d => `تعليق جديد من الاستوديو على «${d.title}»${d.w || ""}${d.ref ? " (" + d.ref + ")" : ""}.`, project: d => `فتحنا لك مشروع «${d.name}» في مساحة العمل.`, file: d => `أضفنا ملف «${d.file}» إلى مشروع «${d.name}».`,
        invoice: d => `صدرت لك فاتورة جديدة ${d.no} بقيمة ${d.amount}${d.dueText ? "، وتاريخ استحقاقها " + d.dueText : ""}.`, invoicePaid: d => `وصلت دفعتك ${d.paidNow || ""} للفاتورة ${d.no}. شكراً لك!`,
        invoiceDue: d => `نودّ أن نذكّرك بلطف بالفاتورة ${d.no}، والمبلغ المتبقي ${d.balance}. إن كنت قد أتممت الدفع فلك جزيل الشكر.`,
        invoiceSoon: d => `تذكير ودّي: يحلّ موعد استحقاق الفاتورة ${d.no} في ${d.dueText}، والمبلغ ${d.balance}. إن كنت قد أتممت الدفع فلك جزيل الشكر.`,
        invoiceFollow: d => `نتابع معك بخصوص الفاتورة ${d.no}، والمبلغ المتبقي ${d.balance}. إن كان بوسعنا تسهيل الأمر فيسعدنا أن نسمع منك.`,
        reviewWaiting: d => `النسخة ${d.label} من «${d.title}»${d.w || ""} (${d.ref}) بانتظار رأيك متى سنح وقتك.`, periodReport: d => `تقريرك جاهز: ما أنجزناه ${d.name}.`, extras: d => `على «${d.title}»${d.w || ""} (${d.ref}) إضافة صغيرة بانتظار موافقتك: ${d.note}.`, infoWaiting: d => `ما زلنا بانتظار بعض التفاصيل لبدء «${d.title}»${d.w || ""} (${d.ref}).`,
        recurring: d => `أُضيفت مهمة «${d.title}»${d.w || ""} (${d.ref}) ضمن الجدول الدوري، وموعد تسليمها المؤكد ${d.dateText}.`, added: d => `أضاف الاستوديو ${arTasks(d.count)} «${d.title}» إلى ${d.to || "مشروعك"}${d.date ? "، وموعد التسليم المبدئي " + d.dateText : ""}.`, report: d => `التقرير الشهري لمشروع «${d.name}» جاهز.` },
  en: { accept: d => `Your task "${d.title}"${d.w || ""} (${d.ref}) is accepted. Confirmed delivery: ${d.dateText}.`, info: d => `We need a little more information to start "${d.title}"${d.w || ""} (${d.ref}).`,
        reject: d => `About "${d.title}"${d.w || ""} (${d.ref}): we can't take it as requested — the reason is in your workspace.`, progress: d => `We started working on "${d.title}"${d.w || ""} (${d.ref}).`,
        status: d => `"${d.title}"${d.w || ""} (${d.ref}) is now: ${d.statusText}.`, date: d => `The delivery date of "${d.title}"${d.w || ""} (${d.ref}) is now ${d.dateText}.`, dateNo: d => `The delivery date of "${d.title}"${d.w || ""} (${d.ref}) stays ${d.dateText}.`,
        completed: d => `"${d.title}"${d.w || ""} (${d.ref}) is complete. Thank you!`, deliver: d => d.final ? `The final delivery of "${d.title}"${d.w || ""} (${d.ref}) is ready for review.` : `Version ${d.label} of "${d.title}"${d.w || ""} (${d.ref}) is ready for review.`,
        comment: d => `New comment from the studio on "${d.title}"${d.w || ""}${d.ref ? " (" + d.ref + ")" : ""}.`, project: d => `We opened the project "${d.name}" in your workspace.`, file: d => `We added "${d.file}" to the files of "${d.name}".`,
        invoice: d => `A new invoice ${d.no} for ${d.amount} is ready${d.dueText ? ", due " + d.dueText : ""}.`, invoicePaid: d => `We received your payment ${d.paidNow || ""} for invoice ${d.no}. Thank you!`,
        invoiceDue: d => `A gentle reminder about invoice ${d.no}; the remaining balance is ${d.balance}. If you have already settled it, thank you.`,
        invoiceSoon: d => `A gentle reminder: invoice ${d.no} is due on ${d.dueText}, for ${d.balance}. If you have already settled it, thank you.`,
        invoiceFollow: d => `Following up on invoice ${d.no}; ${d.balance} is still due. If we can make it easier, we would be glad to hear from you.`,
        reviewWaiting: d => `Version ${d.label} of "${d.title}"${d.w || ""} (${d.ref}) is waiting for your review whenever you have a moment.`, periodReport: d => `Your report is ready: what we did ${d.name}.`, extras: d => `A small addition on "${d.title}"${d.w || ""} (${d.ref}) awaits your approval: ${d.note}.`, infoWaiting: d => `We are still waiting for a few details to start "${d.title}"${d.w || ""} (${d.ref}).`,
        recurring: d => `"${d.title}"${d.w || ""} (${d.ref}) was added from your recurring schedule; confirmed delivery ${d.dateText}.`, added: d => `The studio added ${d.count > 1 ? d.count + " tasks" : "a task"}, "${d.title}", to ${d.to || "your project"}${d.date ? "; provisional delivery " + d.dateText : ""}.`, report: d => `The monthly report for "${d.name}" is ready.` } };
// the e-mail for one event, built once: tellClient sends it, the admin's send sheet previews it
export function composeMail(u, t, kind, extra, hash){
  extra = extra || {}; const lang = u.lang === "en" ? "en" : "ar", en = lang === "en", L = ST_LABEL[lang];
  const T = {
    accept:  en ? ["Task accepted · " + t.ref, `<b style="color:#fff">${h(t.title)}</b>${t.where || ""} is accepted. Confirmed delivery date: <b style="color:#3FE0E8">${h(fmtDate(t.confirmed_date, lang))}</b>.`]
                : ["قُبلت مهمتك · " + t.ref, `قبلنا مهمة <b style="color:#fff">${h(t.title)}</b>${t.where || ""}. موعد التسليم المؤكد: <b style="color:#3FE0E8">${h(fmtDate(t.confirmed_date, lang))}</b>.`],
    info:    en ? ["We need a little more · " + t.ref, `To start <b style="color:#fff">${h(t.title)}</b>${t.where || ""} we need:`] : ["نحتاج إلى أمر بسيط منك · " + t.ref, `لنبدأ مهمة <b style="color:#fff">${h(t.title)}</b>${t.where || ""} نحتاج إلى ما يلي:`],
    reject:  en ? ["About your task · " + t.ref, `We can't take <b style="color:#fff">${h(t.title)}</b>${t.where || ""} as requested.`] : ["بخصوص مهمتك · " + t.ref, `تعذّر علينا تنفيذ مهمة <b style="color:#fff">${h(t.title)}</b>${t.where || ""} كما طُلبت.`],
    progress:en ? ["Work has started · " + t.ref, `We started working on <b style="color:#fff">${h(t.title)}</b>${t.where || ""}.`] : ["بدأ العمل · " + t.ref, `بدأنا تنفيذ <b style="color:#fff">${h(t.title)}</b>${t.where || ""}.`],
    date:    en ? ["New delivery date · " + t.ref, `The confirmed delivery date for <b style="color:#fff">${h(t.title)}</b>${t.where || ""} is now <b style="color:#3FE0E8">${h(fmtDate(t.confirmed_date, lang))}</b>.`]
                : ["موعد تسليم جديد · " + t.ref, `أصبح موعد التسليم المؤكد لمهمة <b style="color:#fff">${h(t.title)}</b>${t.where || ""} <b style="color:#3FE0E8">${h(fmtDate(t.confirmed_date, lang))}</b>.`],
    dateNo:  en ? ["About the date change · " + t.ref, `We kept the delivery date of <b style="color:#fff">${h(t.title)}</b>${t.where || ""} on <b style="color:#3FE0E8">${h(fmtDate(t.confirmed_date, lang))}</b>.`]
                : ["بخصوص تغيير الموعد · " + t.ref, `بقي موعد تسليم <b style="color:#fff">${h(t.title)}</b>${t.where || ""} كما هو: <b style="color:#3FE0E8">${h(fmtDate(t.confirmed_date, lang))}</b>.`],
    completed: en ? ["Task completed · " + t.ref, `<b style="color:#fff">${h(t.title)}</b>${t.where || ""} is complete. Thank you!`] : ["اكتملت المهمة · " + t.ref, `اكتملت مهمة <b style="color:#fff">${h(t.title)}</b>${t.where || ""}. شكراً لك!`],
    status:  en ? ["Task update · " + t.ref, `<b style="color:#fff">${h(t.title)}</b>${t.where || ""} is now: <b style="color:#3FE0E8">${h(L[t.status] || t.status)}</b>.`] : ["تحديث على مهمتك · " + t.ref, `أصبحت حالة مهمة <b style="color:#fff">${h(t.title)}</b>${t.where || ""}: <b style="color:#3FE0E8">${h(L[t.status] || t.status)}</b>.`],
    deliver: en ? [(extra && extra.final ? "Final delivery is ready · " : "Version " + (extra && extra.label) + " is ready · ") + t.ref, `<b style="color:#fff">${h(t.title)}</b>${t.where || ""} — <b style="color:#3FE0E8">${h(extra && extra.label)}</b> is ready for you. Take a look and send us your approval or your notes.`]
                 : [(extra && extra.final ? "التسليم النهائي جاهز · " : "النسخة " + (extra && extra.label) + " جاهزة · ") + t.ref, `<b style="color:#fff">${h(t.title)}</b>${t.where || ""} — النسخة <b style="color:#3FE0E8">${h(extra && extra.label)}</b> جاهزة. اطّلع عليها وأرسل إلينا موافقتك أو ملاحظاتك.`],
    comment: en ? ["New comment from the studio" + (t.ref ? " · " + t.ref : ""), `On <b style="color:#fff">${h(t.title)}</b>${t.where || ""}:`] : ["تعليق جديد من الاستوديو" + (t.ref ? " · " + t.ref : ""), `على <b style="color:#fff">${h(t.title)}</b>${t.where || ""}:`],
    invoice: en ? ["Invoice " + extra.no + " · Eyeblink Studio", `Your invoice <b style="color:#fff">${h(extra.no)}</b> for <b style="color:#3FE0E8">${h(extra.amount)}</b> is below${extra.due ? ", due <b style=\"color:#fff\">" + h(fmtDate(extra.due, lang)) + "</b>" : ""}.`]
                 : ["فاتورة " + extra.no + " · Eyeblink Studio", `تجد أدناه فاتورتك <b style="color:#fff">${h(extra.no)}</b> بقيمة <b style="color:#3FE0E8">${h(extra.amount)}</b>${extra.due ? "، وتاريخ استحقاقها <b style=\"color:#fff\">" + h(fmtDate(extra.due, lang)) + "</b>" : ""}.`],
    invoicePaid: en ? ["Payment received · " + extra.no, `We received <b style="color:#3FE0E8">${h(extra.paidNow || "")}</b> for invoice <b style="color:#fff">${h(extra.no)}</b>. Thank you! The updated invoice is below.`]
                    : ["وصلت دفعتك · " + extra.no, `وصلتنا دفعتك <b style="color:#3FE0E8">${h(extra.paidNow || "")}</b> للفاتورة <b style="color:#fff">${h(extra.no)}</b>. شكراً لك! تجد الفاتورة المحدّثة أدناه.`],
    invoiceDue: en ? ["A gentle reminder · invoice " + extra.no, `A gentle reminder about invoice <b style="color:#fff">${h(extra.no)}</b>; the remaining balance is <b style="color:#3FE0E8">${h(extra.balance)}</b>. If you have already settled it, thank you, and please disregard this note. We are always happy to help with any question.`]
                   : ["تذكير ودّي · الفاتورة " + extra.no, `نودّ أن نذكّرك بلطف بالفاتورة <b style="color:#fff">${h(extra.no)}</b>، والمبلغ المتبقي <b style="color:#3FE0E8">${h(extra.balance)}</b>. إن كنت قد أتممت الدفع فلك جزيل الشكر، ويسعدنا دائماً الإجابة عن أي استفسار.`],
    invoiceSoon: en ? ["A gentle reminder · invoice " + extra.no + " is due soon", `A gentle reminder that invoice <b style="color:#fff">${h(extra.no)}</b> is due on <b style="color:#fff">${h(fmtDate(extra.due, lang))}</b>, for <b style="color:#3FE0E8">${h(extra.balance)}</b>. If you have already settled it, thank you.`]
                    : ["تذكير ودّي · الفاتورة " + extra.no + " تستحق قريباً", `نودّ أن نذكّرك بلطف بأن الفاتورة <b style="color:#fff">${h(extra.no)}</b> يحلّ موعد استحقاقها في <b style="color:#fff">${h(fmtDate(extra.due, lang))}</b>، والمبلغ <b style="color:#3FE0E8">${h(extra.balance)}</b>. إن كنت قد أتممت الدفع فلك جزيل الشكر.`],
    invoiceFollow: en ? ["About invoice " + extra.no, `We are following up on invoice <b style="color:#fff">${h(extra.no)}</b>; the remaining balance is <b style="color:#3FE0E8">${h(extra.balance)}</b>. If we can make it easier, with another payment method or a date that suits you better, we would be glad to hear from you.`]
                      : ["بخصوص الفاتورة " + extra.no, `نتابع معك بخصوص الفاتورة <b style="color:#fff">${h(extra.no)}</b>، والمبلغ المتبقي <b style="color:#3FE0E8">${h(extra.balance)}</b>. إن كان بوسعنا تسهيل الأمر، كطريقة دفع أخرى أو موعد يناسبك أكثر، فيسعدنا أن نسمع منك.`],
    reviewWaiting: en ? ["Version " + extra.label + " is waiting for your review · " + t.ref, `We recently sent you version <b style="color:#3FE0E8">${h(extra.label)}</b> of <b style="color:#fff">${h(t.title)}</b>${t.where || ""}. We look forward to your thoughts whenever you have a moment; your approval or notes help us finish on time.`, "Review the version",
                         t.confirmed_date ? `<p style="margin:16px 0 0;font-size:13px;color:#8E9BB8">Confirmed delivery: ${h(fmtDate(t.confirmed_date, lang))}</p>` : ""]
                      : ["النسخة " + extra.label + " بانتظار رأيك · " + t.ref, `أرسلنا إليك مؤخراً النسخة <b style="color:#3FE0E8">${h(extra.label)}</b> من <b style="color:#fff">${h(t.title)}</b>${t.where || ""}. نتطلع إلى رأيك متى سنح وقتك؛ فموافقتك أو ملاحظاتك تساعدنا على إكمال العمل في موعده.`, "راجع النسخة",
                         t.confirmed_date ? `<p style="margin:16px 0 0;font-size:13px;color:#8E9BB8">موعد التسليم المؤكد: ${h(fmtDate(t.confirmed_date, lang))}</p>` : ""],
    infoWaiting: en ? ["We are still waiting for a few details · " + t.ref, `To start <b style="color:#fff">${h(t.title)}</b>${t.where || ""} we need what we asked for:`, "Send the details", `<p style="margin:16px 0 0;font-size:13px;color:#8E9BB8">As soon as they arrive, we begin.</p>`]
                    : ["ما زلنا بانتظار بعض التفاصيل · " + t.ref, `لنبدأ تنفيذ <b style="color:#fff">${h(t.title)}</b>${t.where || ""} نحتاج إلى ما طلبناه منك:`, "أرسل التفاصيل", `<p style="margin:16px 0 0;font-size:13px;color:#8E9BB8">حالما تصلنا نبدأ مباشرة.</p>`],
    extras: en ? ["A small addition awaits your approval · " + t.ref, `Before we start <b style="color:#fff">${h(t.title)}</b>${t.where || ""}, we would like to share what goes beyond the scope we agreed on: <b style="color:#3FE0E8">${h(extra.note || "")}</b>. We would be glad to hear what you prefer.`, "Review it"]
                : ["إضافة بانتظار موافقتك · " + t.ref, `قبل أن نبدأ تنفيذ <b style="color:#fff">${h(t.title)}</b>${t.where || ""}، نودّ أن نطلعك على ما يتجاوز الإطار المتفق عليه: <b style="color:#3FE0E8">${h(extra.note || "")}</b>. يسعدنا أن نعرف ما تفضّله.`, "راجع الإضافة"],
    periodReport: en ? ["What we did · " + (extra.name || ""), "", "Open the full report"] : ["ما أنجزناه · " + (extra.name || ""), "", "افتح التقرير الكامل"],
    recurring: en ? ["Recurring task added · " + t.ref, `<b style="color:#fff">${h(t.title)}</b>${t.where || ""} was added from your recurring schedule. Confirmed delivery date: <b style="color:#3FE0E8">${h(fmtDate(t.confirmed_date, lang))}</b>.`]
                  : ["مهمة دورية جديدة · " + t.ref, `أُضيفت مهمة <b style="color:#fff">${h(t.title)}</b>${t.where || ""} ضمن الجدول الدوري المتفق عليه. موعد التسليم المؤكد: <b style="color:#3FE0E8">${h(fmtDate(t.confirmed_date, lang))}</b>.`],
    added:   en ? [(extra.count > 1 ? extra.count + " new tasks from the studio · " : "New task from the studio · ") + t.ref, `The studio added <b style="color:#fff">${h(t.title)}</b> to ${h(extra.to || "your project")}${t.confirmed_date ? `. Provisional delivery date: <b style="color:#3FE0E8">${h(fmtDate(t.confirmed_date, lang))}</b>` : ""}.`]
                 : [arTasks(extra.count, true) + " من الاستوديو · " + t.ref, `أضاف الاستوديو ${arTasks(extra.count)} <b style="color:#fff">${h(t.title)}</b> إلى ${h(extra.to || "مشروعك")}${t.confirmed_date ? `. موعد التسليم المبدئي: <b style="color:#3FE0E8">${h(fmtDate(t.confirmed_date, lang))}</b>` : ""}.`],
    report:  en ? ["Monthly report · " + (extra.name || ""), `Here is the monthly report for <b style="color:#fff">${h(extra.name || "")}</b>.`] : ["التقرير الشهري · " + (extra.name || ""), `تجد أدناه التقرير الشهري لمشروع <b style="color:#fff">${h(extra.name || "")}</b>.`],
    file:    en ? ["New file in " + (extra && extra.name), `The studio added <b style="color:#fff">${h(extra && extra.file)}</b> to the files of <b style="color:#fff">${h(extra && extra.name)}</b>.`]
                 : ["ملف جديد في مشروع " + (extra && extra.name), `أضاف الاستوديو ملف <b style="color:#fff">${h(extra && extra.file)}</b> إلى ملفات مشروع <b style="color:#fff">${h(extra && extra.name)}</b>.`],
    project: en ? ["New project in your workspace", `The studio opened <b style="color:#fff">${h(extra && extra.name)}</b> for you. You can send tasks to it from your workspace.`]
                : ["مشروع جديد في مساحة العمل", `فتح لك الاستوديو مشروع <b style="color:#fff">${h(extra && extra.name)}</b>، ويمكنك إرسال مهامك إليه من مساحة العمل.`],
  }[kind]; if (!T) return null;
    const note = extra.note ? `<p style="margin:14px 0 0;padding:12px 14px;border-radius:12px;background:#121a48;color:#DCE3F0">${h(extra.note).replace(/\n/g, "<br>")}</p>` : "";
    const wsLink = SITE + (en ? "/en" : "") + "/workspace" + hash;
    const html = extra.inv ? mail(lang, T[0], billTicket(extra.inv, lang, T[1] + note, wsLink), null, null, greet({ name: u.name, lang }), { bare: true })   // invoices: the ticket is the whole e-mail
      : extra.report ? mail(lang, T[0], reportCard(extra.report, lang, T[1] + note, wsLink), null, null, greet({ name: u.name, lang }), { bare: true })   // the monthly report: the scoreboard
      : extra.preport ? mail(lang, en ? "What we did together" : "ما أنجزناه معاً", periodCard(extra.preport, lang, extra.studioNote || extra.preport.note || ""), T[2], wsLink, greet({ name: u.name, lang }), { label: "REPORT" })   // the periodic report
      : mail(lang, T[0], `<p style="margin:0">${T[1]}</p>` + note + (T[3] || ""), T[2] || (en ? "Open in my workspace" : "افتح في مساحة العمل"), wsLink, greet({ name: u.name, lang }));
    return { subject: T[0], html };
}
export function tellData(t, extra){ return { title: t.title || "", ref: t.ref || "", date: t.confirmed_date || null, status: t.status || null, label: extra.label, final: extra.final || undefined, name: extra.name, project: extra.project, to: extra.to, w: extra.w || "", count: extra.count || undefined, file: extra.file, note: extra.note ? excerpt(extra.note, 160) : undefined,
    no: extra.no, amount: extra.amount, balance: extra.balance, paidNow: extra.paidNow, due: extra.due || undefined, month: extra.month }; }
// the admin's choice from the send sheet: { ch:{ email, push, wa }, at } — at = a later time (kept in scheduled_sends until then)
export function cleanNotify(v){ if (!v || typeof v !== "object") return null;
  const ch = { email: !!(v.ch && v.ch.email), push: !!(v.ch && v.ch.push), wa: !!(v.ch && v.ch.wa) };
  const t = v.at ? new Date(v.at) : null, at = t && !isNaN(t) && t > Date.now() + 60000 && t < Date.now() + 90 * 864e5 ? t.toISOString() : null;
  return { ch, at, note: clip(v.note, 600) }; }
export async function tellAdmin(ctx, env, t, kind, extra){
  const n = ctx && ctx.notify; extra = n ? { ...(extra || {}), ch: n.ch, ...(n.note ? { studioNote: n.note } : {}) } : extra;
  if (n && n.at) { const D = await db(env); if (D) { await D.prepare("INSERT INTO scheduled_sends (at, recipient, kind, t, extra, created_at) VALUES (?,?,?,?,?,?)")
    .bind(n.at, String(t.client_email || "").toLowerCase(), kind, JSON.stringify(t), JSON.stringify(extra), now()).run(); return; } }
  return tellClient(env, t, kind, extra);
}
// where a task sits, in words: «حلقة 4» ضمن برنامج «محراب» — from its ref, or (before it exists) from the chosen project; "__single" is one-off work
export async function projWhere(D, pid, ref, en){
  let pr = null;
  try { pr = pid === "__single" ? { name: "", single: 1 } : pid ? await D.prepare("SELECT name, type, single FROM projects WHERE id=?").bind(String(pid).slice(0, 40)).first()
    : ref ? await D.prepare("SELECT p.name, p.type, p.single FROM tasks k JOIN projects p ON p.id=k.project_id WHERE k.ref=?").bind(ref).first() : null; } catch {}
  if (!pr) return {};
  const nm = pr.single ? (en ? "One-off work" : "أعمال منفردة") : pr.name, prog = !en && pr.type === "program" && !/^برنامج/.test(nm);
  const to = en ? `"${nm}"` : (prog ? "برنامج " : "") + "«" + nm + "»";
  return { project: nm, to, w: en ? " in " + to : " ضمن " + to };
}
export async function tellClient(env, t, kind, extra){
  extra = extra || {};
  const u = await userOf(env, t.client_email); if (!u) return;
  const D = await db(env).catch(() => null), cat = CAT[kind] || "tasks", lang = u.lang === "en" ? "en" : "ar", en = lang === "en", L = ST_LABEL[lang];
  const hash = extra.hash || (kind === "project" ? "#w/p/" + extra.id : "#w/t/" + t.ref);
  if (D && t.ref && !extra.to) extra = { ...extra, ...(await projWhere(D, null, t.ref, en)) };
  t = { ...t, where: extra.w ? h(extra.w) : "" };
  const data = tellData(t, extra), ch = extra.ch;   // ch: the admin's channel choice (in-app is always kept)
  // 1) in-app — always on
  if (D) { try { await D.prepare("INSERT INTO notifications (recipient, kind, cat, link, data, created_at) VALUES (?,?,?,?,?,?)").bind(u.email, kind, cat, hash, JSON.stringify(data), now()).run(); } catch {} }
  if (D && kind === "periodReport" && extra.rid) { try { await D.prepare("UPDATE client_reports SET sent_at=?, note=? WHERE id=?").bind(now(), extra.studioNote || "", extra.rid).run(); } catch {} }
  const P = D ? await prefsOf(D, u.email).catch(() => null) : null, jobs = [];
  // 2) e-mail — unless the client switched this category off
  if ((!ch || ch.email) && (!P || P.email_cats[cat] || ESSENTIAL.includes(cat))) jobs.push((async () => {
    const m = composeMail(u, t, kind, extra, hash); if (!m) return; const { subject, html } = m;
    const r = await mailSend(env, u.email, subject, html);
    await logSend(D, { channel: "email", recipient: u.email, target: u.email, kind, status: r.ok ? "sent" : r.skip ? "skipped" : r.retry ? "retry" : "failed", error: r.error || r.skip, next: r.retry ? nextTry(1) : null, provider_id: r.id, payload: { to: u.email, subject, html } });
  })());
  // 3) WhatsApp — only with explicit consent, a confirmed number, the category on, and the studio's WhatsApp switched on
  if ((!ch || ch.wa) && P && P.consent && P.wa_cats[cat]) jobs.push((async () => {
    const cfg = await waConfig(env); if (!waReady(env, cfg)) return;
    const f = WA_TXT[lang][kind]; if (!f) return;
    const text = oneLine(f({ ...data, dateText: data.date ? fmtDate(data.date, lang) : "—", dueText: data.due ? fmtDate(data.due, lang) : "", statusText: L[data.status] || data.status || "" }), 700);
    const pl = { name: oneLine(u.name, 60), text, path: (en ? "en/" : "") + hash.replace(/^#w\/?/, "") };
    const r = await waSend(env, cfg, P.wa_phone, lang, pl);
    await logSend(D, { channel: "whatsapp", recipient: u.email, target: P.wa_phone, kind, status: r.ok ? "sent" : r.skip ? "skipped" : r.retry ? "retry" : "failed", error: r.error || r.skip, next: r.retry ? nextTry(1) : null, provider_id: r.id, payload: r.ok ? null : { phone: P.wa_phone, lang, p: pl } });
  })());
  // 4) this device (Web Push) — every device the client switched on, for the categories left on
  if ((!ch || ch.push) && D && (!P || P.push_cats[cat])) jobs.push((async () => {
    const subs = (await D.prepare("SELECT * FROM push_subs WHERE email=?").bind(u.email).all()).results; if (!subs.length) return;
    const body = shortText(lang, kind, data, L); if (!body) return;
    const url = SITE + (en ? "/en" : "") + "/workspace" + hash;
    for (const sub of subs) { const r = await pushSend(D, sub, { title: "Eyeblink Studio", body, url, tag: (t.ref || kind), lang, dir: en ? "ltr" : "rtl" }).catch(e => ({ ok: false, error: String(e).slice(0, 120) }));
      await logSend(D, { channel: "push", recipient: u.email, target: new URL(sub.endpoint).hostname, kind, status: r.ok ? "sent" : "failed", error: r.error }); }
  })());
  // 5) Telegram — once the client linked their chat with the studio's bot
  if ((!ch || ch.push) && D && (!P || P.tg_cats[cat])) jobs.push((async () => {
    const link = await D.prepare("SELECT * FROM tg_links WHERE email=?").bind(u.email).first(); if (!link || !tgTok(env)) return;
    const body = shortText(lang, kind, data, L); if (!body) return;
    const r = await tgSend(env, link.chat_id, "✦ Eyeblink Studio\n\n" + body, SITE + (en ? "/en" : "") + "/workspace" + hash, en ? "Open in my workspace" : "افتح في مساحة العمل");
    await logSend(D, { channel: "telegram", recipient: u.email, target: link.username ? "@" + link.username : "chat", kind, status: r.ok ? "sent" : "failed", error: r.error, provider_id: r.id });
  })());
  await Promise.allSettled(jobs);
}
// the team's two reminders, in the site's template; Modern Standard Arabic, English for members who chose it
export function teamMail(kind, m, t){ const en = m.lang === "en", lang = en ? "en" : "ar", W = s => `<b style="color:#fff">${h(s)}</b>`, link = SITE + "/team";
  const when = t.due ? new Date(t.due + "T12:00:00Z").toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { weekday: "long", day: "numeric", month: "long" }) : "";
  const muted = x => `<p style="margin:16px 0 0;font-size:13px;line-height:1.8;color:#8E9BB8">${x}</p>`;
  if (kind === "soon") return [en ? "Due soon · " + t.title : "موعد التسليم يقترب · " + t.title,
    mail(lang, en ? "Your delivery date is near" : "موعد التسليم يقترب", `<p style="margin:0 0 12px">${en ? "A reminder that " + W(t.title) + " is due on " : "نذكّرك بأن موعد تسليم مهمة " + W(t.title) + " هو "}<b style="color:#3FE0E8">${h(when)}</b>.</p>` +
      muted(en ? "If you need anything clarified, or more time, tell us early so we can arrange it together." : "إن احتجت إلى أي توضيح أو وقت إضافي، فأخبرنا مبكراً لنرتّب الأمر معاً."), en ? "Open the task" : "افتح المهمة", link, greet({ name: m.name, lang }), { label: "TEAM" })];
  return [en ? "About " + t.title : "بخصوص مهمة " + t.title,
    mail(lang, en ? "Checking in on your task" : "نودّ الاطمئنان على سير المهمة", `<p style="margin:0 0 12px">${en ? W(t.title) + " has passed its agreed delivery date. We would like to check in: upload what you have so far, or tell us the new expected date." : "تجاوزت مهمة " + W(t.title) + " موعد تسليمها المتفق عليه. نودّ الاطمئنان على سيرها: ارفع ما أنجزته حتى الآن، أو أخبرنا بالموعد الجديد المتوقع."}</p>` +
      muted(en ? "The studio receives this note too, so we can help if you need it." : "يصل الاستوديو هذا التنبيه أيضاً، لنساعدك إن احتجت."), en ? "Open the task" : "افتح المهمة", link, greet({ name: m.name, lang }), { label: "TEAM" })];
}
// samples for the Templates tab: the real builders with clearly sample data
export function tplSample(kind, lang){
  const en = lang === "en", name = en ? "Sarah" : "سارة", due = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  const info = { when: new Date().toLocaleString(en ? "en-GB" : "ar-u-nu-latn", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dubai" }), device: en ? "Chrome on Windows" : "Chrome على Windows", place: en ? "Dubai, United Arab Emirates (approximate)" : "دبي، الإمارات (تقريبي)" };
  if (["welcome", "welcomeGoogle", "verify", "device", "password", "code"].includes(kind)) return accountMail(kind, lang, name, { link: SITE + (en ? "/en" : "") + "/account", code: "482916", info });
  if (kind === "teamSoon" || kind === "teamLate") { const r = teamMail(kind === "teamSoon" ? "soon" : "late", { name: en ? "Nour" : "نور", lang }, { title: en ? "Offer launch poster" : "بوستر إطلاق العرض", due }); return { subject: r[0], html: r[1] }; }
  const u = { name, lang, email: "client@example.com" }, t = { client_email: u.email, ref: "T-A62CA", title: en ? "Apartments reel" : "ريل عرض الشقق", confirmed_date: due, status: "feedback", studio_note: "" };
  const inv = { id: "sample", no: "INV-2026-0006", items: [{ desc: en ? "Monthly reels · November" : "ريلز شهرية · نوفمبر", qty: 1, unit: 300 }], currency: "$", total: 300, paid: 0, refunded: 0, discount: 0, balance: 300, status: "pending", state: kind === "invoiceFollow" ? "overdue" : "pending", due_date: due, issue_date: new Date().toISOString().slice(0, 10), project_name: en ? "Monthly reels" : "ريلز شهرية", note: "" };
  const extra = /^invoice/.test(kind) ? { inv, no: inv.no, amount: "$300", balance: "$300", due } : kind === "infoWaiting" ? { note: en ? "The logo as an SVG, and two product photos" : "الشعار بصيغة SVG، وصورتان للمنتج" } : { label: "V2" };
  return composeMail(u, t, kind, extra, /^invoice/.test(kind) ? "#w/invoices/sample" : "#w/t/T-A62CA");
}
// to the studio: the in-app inbox in the admin panel + the e-mail/Telegram it already had
export function toStudio(ctx, env, subject, text){
  const m = /T-[A-Z0-9]{4,}/.exec(subject);
  later(ctx, (async () => { try { const D = await db(env); if (D) await D.prepare("INSERT INTO notifications (recipient, kind, cat, link, data, created_at) VALUES ('studio','event','studio',?,?,?)")
    .bind(m ? "#tasks/" + m[0] : "#tasks", JSON.stringify({ subject, text: excerpt(text, 260) }), now()).run(); } catch {} await notifyStudio(env, subject, text); })());
}
// failed sends come back here: a few at a time, at most every 5 minutes, on ordinary traffic
export async function retryRow(env, D, r){
  let p = null; try { p = JSON.parse(r.payload || "null"); } catch {} if (!p) return { ok: false, error: "nothing to resend" };
  const res = r.channel === "email" ? await mailSend(env, p.to, p.subject, p.html) : await waSend(env, await waConfig(env), p.phone, p.lang, p.p);
  const n = r.attempts + 1, st = res.ok ? "sent" : res.skip ? "skipped" : (res.retry && n <= BACKOFF.length) ? "retry" : "failed";
  await D.prepare("UPDATE notify_log SET status=?, attempts=?, error=?, next_try_at=?, provider_id=COALESCE(?, provider_id), payload=? WHERE id=?")
    .bind(st, n, res.ok ? null : (res.error || res.skip || null), st === "retry" ? nextTry(n) : null, res.id || null, r.payload, r.id).run();
  return res;
}

// Telegram calls this when someone writes to the bot. Only "/start <one-time code>" (link) and "/stop" (unlink) do anything.
export async function tgHook(ctx){ const { request, env } = ctx, conf = await tgConf(env);
  if (!conf || !conf.secret || request.headers.get("x-telegram-bot-api-secret-token") !== conf.secret) return json({ ok: false }, 401);
  const up = await request.json().catch(() => ({})), m = up.message || {}, chat = m.chat && m.chat.id, text = String(m.text || "").trim();
  if (!chat || (m.chat.type && m.chat.type !== "private")) return json({ ok: true });
  const D = await db(env); if (!D) return json({ ok: true });
  const st = /^\/start(?:@\w+)?\s+([a-f0-9]{24})$/.exec(text);
  if (st) { const email = await env.EB.get("tglink:" + st[1]); if (!email) { await tgSend(env, chat, "انتهت صلاحية رابط الربط. افتح إعدادات الإشعارات في مساحة العمل واضغط «اربط تيليغرام» من جديد.\n\nThis link has expired — open your workspace notification settings and tap “Link Telegram” again."); return json({ ok: true }); }
    await env.EB.delete("tglink:" + st[1]);
    const u = await userOf(env, email), en = u && u.lang === "en";
    await D.batch([D.prepare("DELETE FROM tg_links WHERE chat_id=? OR email=?").bind(String(chat), email), D.prepare("INSERT INTO tg_links (email, chat_id, username, linked_at) VALUES (?,?,?,?)").bind(email, String(chat), (m.from && m.from.username) || null, now())]);
    await act(D, { actor: email, actor_name: u ? u.name : email, client_email: email, kind: "tg_linked", data: {} });
    await tgSend(env, chat, en ? "✦ Linked. Updates from Eyeblink Studio about your projects will arrive here. Send /stop any time to turn them off." : "✦ تم الربط. ستصلك هنا تحديثات Eyeblink Studio عن مشاريعك ومهامك. أرسل /stop في أي وقت لإيقافها.");
    return json({ ok: true }); }
  if (/^\/stop\b/.test(text)) { const l = await D.prepare("SELECT email FROM tg_links WHERE chat_id=?").bind(String(chat)).first();
    if (l) { await D.prepare("DELETE FROM tg_links WHERE chat_id=?").bind(String(chat)).run(); await act(D, { actor: l.email, actor_name: l.email, client_email: l.email, kind: "tg_unlinked", data: {} }); }
    await tgSend(env, chat, "أوقفنا الرسائل هنا. يمكنك إعادة الربط من إعدادات الإشعارات في مساحة العمل.\n\nStopped. You can link again from your workspace notification settings."); return json({ ok: true }); }
  return json({ ok: true });
}
