// What the studio does about messages: the send sheet (a message as it will look, before it goes), the automatic
// rules, the morning digest, sends kept for later or waiting for a yes, the log, the channels (WhatsApp, Telegram),
// and the reports sent to clients. One function per action; the table at the end names each the way the panel sends
// it (studio/actions.js gathers the tables).
import { json, randHex, SITE, h, siteSettings, later, rulesOf, RULES } from "../../shared.js";
import { STATUSES, today, isDate, clip, parse, userOf, ST_LABEL, isMonth, gulf } from "../core.js";
import { money, effStatus, cleanItems, invoiceWork, billPage, invoiceOf, invoiceArgs } from "../billing.js";
import { monthReport, prevMonth, RINC, rcfgOf, dAdd, rNext, reportArgs, makeReport } from "../reports.js";
import { CAT, waCard, ESSENTIAL, normPhone, prefsOf, waConfig, waReady, tgTok, tgApi, shortText, logSend, waSend, composeMail, tellData, tellAdmin, projWhere, tplSample, retryRow } from "../notify.js";
import { sendReport, runRules, digestData, digestMail, runDigest, dropStale, sendScheduled } from "../jobs.js";
async function sendMonthReport({ ctx, d, env, D }) { const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.project, 40)).first(); if (!p) return json({ ok: false }, 404);
  const month = isMonth(d.month) ? d.month : prevMonth(); await sendReport(ctx, env, D, p, month); return json({ ok: true, month }); }
async function notifyPreview({ d, env, D }) {   // the send sheet: the exact e-mail, the WhatsApp text to copy, and which channels reach this client
  const kind = clip(d.kind, 20); let t, extra = {};
  if (d.pending) { const p = await D.prepare("SELECT * FROM pending_sends WHERE id=?").bind(+d.pending || 0).first(); if (!p) return json({ ok: false }, 404); t = JSON.parse(p.t); extra = JSON.parse(p.extra); }
  else if (d.creport) { const r = await D.prepare("SELECT * FROM client_reports WHERE id=?").bind(clip(d.creport, 20)).first(); if (!r) return json({ ok: false }, 404); ({ t, extra } = await reportArgs(env, D, r)); }
  else if (d.invoice) { const x = await invoiceOf(D, d.invoice); if (!x) return json({ ok: false }, 404); ({ t, extra } = invoiceArgs(x, kind)); }
  else if (d.ref) { const row = await D.prepare("SELECT * FROM tasks WHERE ref=? OR id=?").bind(clip(d.ref, 40), clip(d.ref, 40)).first(); if (!row) return json({ ok: false }, 404);
    const o = d.over || {}; t = { ...parse(row), ...(STATUSES.includes(o.status) ? { status: o.status } : {}), ...(isDate(o.confirmed_date) ? { confirmed_date: o.confirmed_date } : {}) };
    extra = { label: clip(d.label, 20), final: !!d.final, note: clip(d.note, 4000) };
    if (kind === "deliver" && !extra.label) extra.label = d.final ? "Final" : "V" + (((await D.prepare("SELECT MAX(version) AS v FROM deliverables WHERE task_id=?").bind(row.id).first()).v || 0) + 1); }
  else if (d.project) { const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.project, 40)).first(); if (!p) return json({ ok: false }, 404);
    t = { client_email: p.client_email, ref: "", title: p.name }; extra = { id: p.id, name: p.name, file: clip(d.file, 120), note: clip(d.note, 4000), hash: "#w/p/" + p.id + (kind === "file" ? "/files" : kind === "comment" ? "/talk" : "") };
    if (kind === "report") { const month = isMonth(d.month) ? d.month : prevMonth(); Object.assign(extra, { report: await monthReport(D, p, month), month, hash: "#w/p/" + p.id + "/report/" + month }); } }
  else if (d.client && kind === "invoice" && d.draft && typeof d.draft === "object") { const g = d.draft, email = String(d.client).toLowerCase().trim();
    const items = cleanItems(g.items), PN = Object.fromEntries((await D.prepare("SELECT id, name FROM projects WHERE client_email=?").bind(email).all()).results.map(p => [p.id, p.name]));
    for (const i of items) { i.pname = PN[i.project] || ""; if (!i.pname) { delete i.project; delete i.pname; } }
    const cur = clip(g.currency, 8) || "$", total = Math.max(0, money(money(items.reduce((a, i) => a + i.unit * i.qty, 0)) - Math.max(0, money(g.discount)))), paid = Math.min(total, Math.max(0, money(g.credit)));
    let n = +((await D.prepare("SELECT n FROM seq WHERE name='inv'").first().catch(() => null)) || {}).n || +(await env.EB.get("invseq") || 0), no;
    for (let k = 0; k < 50; k++) { no = "INV-" + new Date().getFullYear() + "-" + String(++n).padStart(4, "0"); if (!(await D.prepare("SELECT 1 FROM invoices WHERE no=?").bind(no).first())) break; }
    const ex = g.id ? await invoiceOf(D, clip(g.id, 40)) : null; if (ex) no = ex.no;   // an edit keeps its number, links and what was paid
    const issue = isDate(g.issue_date) ? g.issue_date : today();
    const x = { id: "", no, client_email: email, title: clip(g.title, 140), period: clip(g.period, 60), items, currency: cur, discount: Math.max(0, money(g.discount)), total, paid, payments: [], issue_date: issue, due_date: isDate(g.due_date) ? g.due_date : null,
      status: paid + 0.009 >= total && total > 0 ? "paid" : paid > 0 ? "partial" : "pending", annex: Array.isArray(g.annex) ? g.annex.slice(0, 40) : [], links: ex ? (typeof ex.links === "string" ? JSON.parse(ex.links || "{}") : ex.links || {}) : g.links && typeof g.links === "object" ? g.links : {} };
    if (ex) { x.paid = Math.min(total, ex.paid); x.annex = ex.annex || []; x.status = x.paid + 0.009 >= total && total > 0 ? "paid" : x.paid > 0 ? "partial" : "pending"; }
    x.state = effStatus(x, today()); x.balance = money(total - paid); x.project_name = [...new Set(items.map(i => i.pname).filter(Boolean))].join(" · ");
    ({ t, extra } = invoiceArgs(x, kind)); extra.hash = "#w/invoices"; extra.draft = x; }
  else if (d.client) {   // something not created yet (a new project, task, invoice): the form's own values
    t = { client_email: String(d.client).toLowerCase().trim(), ref: "", title: clip(d.title, 120), confirmed_date: isDate(d.date) ? d.date : null, status: "accepted" }; extra = { name: clip(d.name, 120), id: "" }; }
  else return json({ ok: false }, 400);
  if (d.note !== undefined && extra.preport) extra.studioNote = clip(d.note, 600);
  const u = await userOf(env, t.client_email); if (!u) return json({ ok: true, account: false });
  const lang = u.lang === "en" ? "en" : "ar", en = lang === "en", hash = extra.hash || (kind === "project" ? "#w/p/" + extra.id : "#w/t/" + t.ref);
  if (!extra.to && (d.pid || t.ref)) extra = { ...extra, ...(await projWhere(D, d.pid, t.ref, en)) };
  if (+d.count > 1) extra.count = Math.min(30, Math.round(+d.count));
  t = { ...t, where: extra.w ? h(extra.w) : "" };
  const m = d.client && /^invoice/.test(kind) && !extra.draft ? { subject: "", html: "" } : composeMail(u, t, kind, extra, hash); if (!m) return json({ ok: false, error: "kind" }, 400);
  if (d.client && / · $/.test(m.subject)) { const s2 = m.subject.slice(0, -3); m.html = m.html.split(h(m.subject)).join(h(s2)); m.subject = s2; }   // no task number before it exists
  const P = await prefsOf(D, u.email).catch(() => null), cfg = await waConfig(env), cl = await D.prepare("SELECT phone FROM clients WHERE email=?").bind(u.email).first();
  const devices = (await D.prepare("SELECT (SELECT COUNT(*) FROM push_subs WHERE email=?) + (SELECT COUNT(*) FROM tg_links WHERE email=?) AS n").bind(u.email, u.email).first()).n;
  const line = shortText(lang, kind, tellData(t, extra), ST_LABEL[lang], 700), link = SITE + (en ? "/en" : "") + "/workspace" + hash, first = String(u.name || "").trim().split(/\s+/)[0];
  const wa = (en ? "Hello" + (first ? " " + first : "") + "," : "مرحباً" + (first ? " " + first : "") + "،") + "\n\n*" + m.subject.replace(/\*/g, "") + "*\n" + line + "\n\n" + link + "\n\n" + (en ? "With our regards,\n*Eyeblink Studio*" : "مع خالص التقدير،\n*Eyeblink Studio*");
  const doc = extra.draft ? billPage({ ...extra.draft, links: JSON.stringify(extra.draft.links) }, u, lang, { project: extra.draft.project_name, email: (await siteSettings(env)).email, work: await invoiceWork(D, { ...extra.draft, links: JSON.stringify(extra.draft.links) }, en) }) : undefined;
  return json({ ok: true, account: true, lang, name: u.name || "", subject: m.subject, html: m.html, wa, doc, card: waCard(kind, t, extra, m.subject, line, en), phone: (P && P.wa_phone) || (cl && cl.phone) || "",
    channels: { email: !!(P ? (P.email_cats[CAT[kind] || "tasks"] || ESSENTIAL.includes(CAT[kind] || "tasks")) : true), push: devices > 0, wa: !!(P && P.consent && P.wa_phone && waReady(env, cfg)) },
    why: { email: P && !(P.email_cats[CAT[kind] || "tasks"] || ESSENTIAL.includes(CAT[kind] || "tasks")) ? "off" : "", push: devices > 0 ? "" : "none", wa: !waReady(env, cfg) ? "meta" : !(P && P.consent && P.wa_phone) ? "consent" : "" } });
}
async function reportCfg({ d, D, at }) {
  const email = clip(d.email, 254).toLowerCase(); let row = await D.prepare("SELECT * FROM report_cfg WHERE email=?").bind(email).first();
  if (d.action === "reportCfgSave") { const every = [0, 7, 14, 30, 45, 60].includes(+d.every) ? +d.every : 0, dow = Math.max(0, Math.min(6, parseInt(d.dow) || 0));
    const pids = Array.isArray(d.projects) ? d.projects.map(x => clip(x, 40)).slice(0, 50) : "all", inc = {}; for (const k in RINC) inc[k] = d.inc && d.inc[k] ? 1 : 0;
    await D.prepare("INSERT INTO report_cfg (email, every, dow, mode, projects, inc, started, updated_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET every=excluded.every, dow=excluded.dow, mode=excluded.mode, projects=excluded.projects, inc=excluded.inc, started=COALESCE(report_cfg.started, excluded.started), updated_at=excluded.updated_at")
      .bind(email, every, dow, d.mode === "auto" ? "auto" : "ask", JSON.stringify(pids), JSON.stringify(inc), every ? gulf().toISOString().slice(0, 10) : null, at).run();
    row = await D.prepare("SELECT * FROM report_cfg WHERE email=?").bind(email).first(); }
  const c = rcfgOf(row, email), reports = (await D.prepare("SELECT id, from_d, to_d, sent_at, created_at, data FROM client_reports WHERE email=? ORDER BY created_at DESC LIMIT 30").bind(email).all()).results
    .map(r => { let n = {}; try { n = JSON.parse(r.data).nums; } catch {} return { id: r.id, from: r.from_d, to: r.to_d, sent_at: r.sent_at, nums: n }; });
  return json({ ok: true, cfg: c, next: rNext(c), reports, projects: (await D.prepare("SELECT id, name, type FROM projects WHERE client_email=? AND status!='archived' ORDER BY created_at").bind(email).all()).results });
}
async function reportBuild({ d, env, D }) {   // "send a report now": from the day after the last one (or the last 30 days) to today
  const email = clip(d.email, 254).toLowerCase(), c = rcfgOf(await D.prepare("SELECT * FROM report_cfg WHERE email=?").bind(email).first(), email), td = gulf().toISOString().slice(0, 10);
  const from = isDate(d.from) ? d.from : c.last_to ? dAdd(c.last_to, 1) : dAdd(td, -30), to = isDate(d.to) ? d.to : td;
  if (from > to) return json({ ok: false, error: "range" }, 400);
  const r = await makeReport(env, D, email, from, to, c); return json({ ok: true, id: r.id });
}
async function reportSend({ ctx, d, env, D }) { const r = await D.prepare("SELECT * FROM client_reports WHERE id=?").bind(clip(d.id, 20)).first(); if (!r) return json({ ok: false }, 404);
  const A = await reportArgs(env, D, r);
  await D.prepare("UPDATE report_cfg SET last_to=? WHERE email=? AND (last_to IS NULL OR last_to<?)").bind(r.to_d, r.email, r.to_d).run();
  later(ctx, tellAdmin(ctx, env, A.t, "periodReport", A.extra)); return json({ ok: true, scheduled: !!(ctx.notify && ctx.notify.at) }); }
async function rulesGet({ env }) { return json({ ok: true, ...(await rulesOf(env)), defaults: RULES }); }
async function rulesSave({ d, env }) {
  const cur = await rulesOf(env), r = d.rules || {}, q = d.quiet || {}, rules = {};
  for (const k in RULES) { const v = r[k] || cur.rules[k]; rules[k] = { mode: String(v.mode || ""), days: parseInt(v.days) }; }
  await env.EB.put("rules", JSON.stringify({ rules, quiet: { from: parseInt(q.from ?? cur.quiet.from), to: parseInt(q.to ?? cur.quiet.to), fri: q.fri !== undefined ? !!q.fri : cur.quiet.fri }, digest: { ...cur.digest, ...(d.digest || {}) } }));
  return json({ ok: true, ...(await rulesOf(env)) });   // read back through the same checks
}
async function rulesRun({ env, D }) { return json({ ok: true, ...(await runRules(env, D, true)) }); }   // "check now", outside the hour and the quiet hours
async function pendingAnswer({ ctx, d, env, D, at }) {
  await dropStale(D);
  const p = await D.prepare("SELECT * FROM pending_sends WHERE id=? AND done_at IS NULL").bind(+d.id || 0).first(); if (!p) return json({ ok: false, error: "gone" }, 404);
  const c = await D.prepare("UPDATE pending_sends SET done_at=?, outcome=? WHERE id=? AND done_at IS NULL").bind(at, d.action === "pendingSend" ? "sent" : "skipped", p.id).run(); if (!(c.meta && c.meta.changes)) return json({ ok: false, error: "gone" }, 404);   // two taps send once
  await D.prepare("UPDATE rule_log SET outcome=?, at=? WHERE rule=? AND key=?").bind(d.action === "pendingSend" ? "sent" : "skipped", at, p.rule, p.key).run();
  if (d.action === "pendingSend") later(ctx, tellAdmin(ctx, env, JSON.parse(p.t), p.kind, JSON.parse(p.extra)));
  return json({ ok: true, scheduled: !!(ctx.notify && ctx.notify.at) });
}
async function logView({ d, D }) { const r = await D.prepare("SELECT channel, payload FROM notify_log WHERE id=?").bind(+d.id || 0).first(); let p = null; try { p = JSON.parse(r && r.payload || "null"); } catch {}
  return p && p.html ? json({ ok: true, subject: p.subject, html: p.html }) : json({ ok: false, error: "gone" }, 404); }
async function scheduledNow({ ctx, d, env, D, at }) { await dropStale(D); const r = await D.prepare("SELECT * FROM scheduled_sends WHERE id=? AND sent_at IS NULL AND cancelled_at IS NULL").bind(+d.id || 0).first(); if (!r) return json({ ok: false, error: "gone" }, 404);
  await D.prepare("UPDATE scheduled_sends SET sent_at=? WHERE id=?").bind(at, r.id).run(); later(ctx, sendScheduled(env, D, r)); return json({ ok: true }); }
async function tplPreview({ d }) { const m = tplSample(clip(d.kind, 20), d.lang === "en" ? "en" : "ar"); return m ? json({ ok: true, ...m }) : json({ ok: false }, 400); }
async function digestPreview({ env, D }) { const m = digestMail(await digestData(env, D)); return json({ ok: true, ...m }); }
async function digestNow({ env, D }) { return json({ ok: true, ...(await runDigest(env, D, true)) }); }
async function scheduledCancel({ d, D, at }) { await D.prepare("UPDATE scheduled_sends SET cancelled_at=? WHERE id=? AND sent_at IS NULL").bind(at, +d.id || 0).run(); return json({ ok: true }); }
async function studioRead({ d, D, at }) {
  if (d.all) await D.prepare("UPDATE notifications SET read_at=? WHERE recipient='studio' AND read_at IS NULL").bind(at).run();
  else for (const id of (Array.isArray(d.ids) ? d.ids : []).slice(0, 100).map(Number).filter(Number.isInteger)) await D.prepare("UPDATE notifications SET read_at=? WHERE id=? AND recipient='studio'").bind(at, id).run();
  return json({ ok: true });
}
async function retryNotif({ d, env, D }) {
  const r = await D.prepare("SELECT * FROM notify_log WHERE id=?").bind(+d.id || 0).first(); if (!r) return json({ ok: false }, 404);
  if (r.status === "sent") return json({ ok: true, already: true });
  const res = await retryRow(env, D, r); return json({ ok: !!res.ok, error: res.error || res.skip || null });
}
async function saveWaConfig({ d, env }) {
  const c = { enabled: !!d.enabled, template: clip(d.template, 120).toLowerCase().replace(/[^a-z0-9_]/g, "") || "eyeblink_update", langAr: clip(d.langAr, 10).replace(/[^A-Za-z_]/g, "") || "ar",
    langEn: clip(d.langEn, 10).replace(/[^A-Za-z_]/g, "") || "en", button: d.button !== false, version: /^v\d{2}\.0$/.test(d.version || "") ? d.version : "v25.0" };
  await env.EB.put("wa:config", JSON.stringify(c)); return json({ ok: true, config: c });
}
async function waTest({ d, env, D }) {
  const ph = normPhone(d.phone); if (!ph) return json({ ok: false, error: "phone" }, 400);
  const cfg = await waConfig(env), lang = d.lang === "en" ? "en" : "ar";
  const r = await waSend(env, cfg, ph, lang, { name: "Eyeblink", text: lang === "en" ? "This is a test message from your Eyeblink Studio setup." : "هذه رسالة تجريبية من إعدادات Eyeblink Studio.", path: lang === "en" ? "en/w" : "w" });
  await logSend(D, { channel: "whatsapp", recipient: "studio", target: ph, kind: "test", status: r.ok ? "sent" : r.skip ? "skipped" : "failed", error: r.error || r.skip, provider_id: r.id });
  return json({ ok: !!r.ok, error: r.error || r.skip || null, id: r.id || null });
}
async function tgSetup({ d, env, request, at }) {
  if (!tgTok(env)) return json({ ok: false, error: "no token" }, 409);
  const me = await tgApi(env, "getMe"); if (!me.ok) return json({ ok: false, error: me.description || "telegram" }, 502);
  if (d.off) { await tgApi(env, "deleteWebhook", {}); await env.EB.delete("tg:clients"); return json({ ok: true, off: true }); }
  const secret = randHex(16), hook = new URL(request.url).origin + "/api/work?tg=hook";
  const r = await tgApi(env, "setWebhook", { url: hook, secret_token: secret, allowed_updates: ["message"], drop_pending_updates: true });
  if (!r.ok) return json({ ok: false, error: r.description || "webhook" }, 502);
  await env.EB.put("tg:clients", JSON.stringify({ bot: me.result.username, secret, at }));
  return json({ ok: true, bot: me.result.username, hook });
}
// the actions this file answers, by the name the panel sends
export const actions = {
  sendReport: sendMonthReport, notifyPreview, reportCfgGet: reportCfg, reportCfgSave: reportCfg, reportBuild, reportSend, rulesGet, rulesSave, rulesRun,
  pendingSend: pendingAnswer, pendingSkip: pendingAnswer, logView, scheduledNow, tplPreview, digestPreview, digestNow, scheduledCancel, studioRead,
  retryNotif, waConfig: saveWaConfig, waTest, tgSetup,
};
