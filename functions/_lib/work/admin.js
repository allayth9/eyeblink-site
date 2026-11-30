// The studio's side of /api/work (the panel): everything it reads (adminGet) and every action it takes (adminPost).
// (See core.js for the order of the parts.)
import { isAdmin, json, randHex, SITE, h, siteSettings, fmt, newInvoice, later, rulesOf, RULES, setAvatar, brandKit, brandZip, kvEach, purgeClient, unlinkTeam } from "../shared.js";
import { db } from "../db.js";
import { STATUSES, OPEN, PRIORITIES, PTYPES, cadenceOf, now, today, isDate, clip, cleanLinks, parse, parseP, parseA, parseD, PT_ST, cleanPoints, isUrl, newRef, act, userOf, ST_LABEL, brandOf, monthOf, isMonth, quotaUse, htmlRes, gulf } from "./core.js";
import { carryOf, monthBefore, amt, cleanTerms, extraCost, agreementOf, SINGLE, singlesOf, cycleOf, usageOf, creditOf, unbilledOf, monthLines } from "./agreement.js";
import { releaseInvoice, money, effStatus, parseI, cleanItems, invoiceWork, extraOf, coverOf, workBadges, readInvoicePdf, billPage, invoiceOf, invoiceArgs } from "./billing.js";
import { monthReport, reportPage, prevMonth, RINC, rcfgOf, dAdd, rNext, periodPage, reportArgs, makeReport } from "./reports.js";
import { invoiceMail, CAT, waCard, ESSENTIAL, normPhone, prefsOf, waConfig, waReady, tgTok, tgApi, tgConf, shortText, logSend, waSend, composeMail, tellData, tellAdmin, projWhere, tellClient, tplSample, retryRow } from "./notify.js";
import { deliverablesOf, commentsOf, spaceOf, addComment, addFile } from "./space.js";
import { firstRun, runRecurring, sendReport, runRules, digestData, digestMail, runDigest } from "./jobs.js";
import { purgeCounts, purgeProject, clientsList, CSTATUS, isEmail, agreementsAll, clientRow, ensureClients, clientsOverview } from "./clients.js";
export async function adminGet(request, env, q){
  if (!(await isAdmin(request, env))) return json({ ok: false }, 401);
  const D = await db(env); if (!D) return json({ ok: false, error: "db" }, 503);
  const where = [], args = [];
  if (STATUSES.includes(q.get("status"))) { where.push("t.status=?"); args.push(q.get("status")); }
  if (q.get("client")) { where.push("t.client_email=?"); args.push(q.get("client").toLowerCase()); }
  if (q.get("project")) { where.push("t.project_id=?"); args.push(q.get("project")); }
  const tasks = (await D.prepare(`SELECT t.*, p.name AS project_name FROM tasks t JOIN projects p ON p.id=t.project_id ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY COALESCE(t.confirmed_date, t.requested_date, substr(t.created_at,1,10)) DESC, t.created_at DESC LIMIT 500`).bind(...args).all()).results.map(parse);
  const projects = (await D.prepare(`SELECT p.*, (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND t.status IN (${OPEN.map(s => `'${s}'`).join(",")})) AS open_tasks,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id) AS all_tasks,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND substr(t.created_at,1,7)=? AND t.status NOT IN ('cancelled','rejected')) AS month_tasks FROM projects p ORDER BY p.updated_at DESC`).bind(monthOf(now())).all()).results.map(parseP);
  if (q.get("view") === "billing") {
    const invoices = await workBadges(D, (await D.prepare("SELECT i.*, p.name AS project_name FROM invoices i LEFT JOIN projects p ON p.id=i.project_id ORDER BY COALESCE((SELECT MAX(json_extract(value,'$.date')) FROM json_each(i.payments)), i.issue_date) DESC, i.created_at DESC LIMIT 1000").all()).results.map(x => parseI(x)));
    const projects = (await D.prepare("SELECT id, name, client_email, status, in_pkg FROM projects ORDER BY updated_at DESC").all()).results;
    return json({ ok: true, invoices, projects, agreements: await agreementsAll(D), clients: await clientsList(env), today: today() });
  }
  if (q.get("brandZip")) { const em = clip(q.get("brandZip"), 254).toLowerCase(), c = await clientRow(D, em), uu = await userOf(env, em);
    return brandZip(env, await brandKit(D, em), (c && (c.company || c.name)) || (uu && uu.name) || em.split("@")[0]); }
  if (q.get("creportDoc")) { const r = await D.prepare("SELECT * FROM client_reports WHERE id=?").bind(clip(q.get("creportDoc"), 20)).first(); if (!r) return htmlRes("not found", 404);
    const u = (await userOf(env, r.email)) || { email: r.email, name: "" }; return htmlRes(periodPage(JSON.parse(r.data), u, u.lang === "en" ? "en" : "ar", r.note)); }
  if (q.get("importPdf") || q.get("invoicePdf")) { let k = q.get("importPdf"); if (!k) { const x = await invoiceOf(D, q.get("invoicePdf")); k = x && x.source && x.source.pdf; }
    const v = /^imp:[a-f0-9]{16}$/.test(k || "") ? await env.EB.get(k, "arrayBuffer") : null; if (!v) return htmlRes("not found", 404);
    return new Response(v, { headers: { "content-type": "application/pdf", "content-disposition": "inline", "cache-control": "private, no-store" } }); }
  if (q.get("invoiceDoc")) { const x = await invoiceOf(D, q.get("invoiceDoc")); if (!x) return htmlRes("not found", 404);
    const u = (await userOf(env, x.client_email)) || { email: x.client_email, name: "" };
    return htmlRes(billPage(x, u, q.get("lang") === "en" ? "en" : q.get("lang") === "ar" ? "ar" : (u.lang === "en" ? "en" : "ar"), { project: x.project_name, email: (await siteSettings(env)).email, work: await invoiceWork(D, x, (q.get("lang") || u.lang) === "en") })); }
  if (q.get("view") === "reports") {
    const tasks = (await D.prepare("SELECT t.id, t.ref, t.title, t.client_email, t.project_id, t.status, t.created_at, t.completed_at, t.confirmed_date, t.requested_date, p.name AS project_name FROM tasks t JOIN projects p ON p.id=t.project_id").all()).results;
    const deliverables = (await D.prepare("SELECT task_id, status, is_final, created_at FROM deliverables").all()).results;
    const invoices = (await D.prepare("SELECT id, no, client_email, currency, total, paid, refunded, status, issue_date, due_date, payments, sent_at FROM invoices").all()).results.map(x => { x = parseI(x); delete x.items; return x; });
    const projects = (await D.prepare("SELECT id, name, client_email, status, quota, type FROM projects").all()).results;
    return json({ ok: true, today: today(), tasks, deliverables, invoices, projects, clients: await clientsList(env) });
  }
  if (q.get("view") === "clients") return json({ ok: true, today: today(), clients: await clientsOverview(env, D) });
  if (q.get("profile")) {
    const em = clip(q.get("profile"), 254).toLowerCase(), u0 = await userOf(env, em); let cr = await clientRow(D, em);
    if (!u0 && !cr) return json({ ok: false }, 404);
    if (!cr) { await ensureClients(D, [{ email: em, name: u0.name }]); cr = await clientRow(D, em); }
    const u = u0 || { name: cr.name, email: em, role: "none", lang: "ar" };
    const projects = (await D.prepare(`SELECT p.*, (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id) AS all_tasks, (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND t.status='completed') AS done_tasks,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND t.status IN (${OPEN.map(x => `'${x}'`).join(",")})) AS open_tasks FROM projects p WHERE p.client_email=? ORDER BY p.updated_at DESC`).bind(em).all()).results.map(parseP);
    const tasks = (await D.prepare("SELECT t.id, t.ref, t.title, t.type, t.description, t.status, t.priority, t.requested_date, t.confirmed_date, t.completed_at, t.created_at, t.updated_at, t.created_by, t.over_quota, t.recurring, t.assignee, t.project_id, p.name AS project_name FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.client_email=? ORDER BY COALESCE(t.confirmed_date, t.requested_date, substr(t.created_at,1,10)) DESC, t.created_at DESC LIMIT 400").bind(em).all()).results;
    const files = (await D.prepare("SELECT f.id, f.project_id, f.task_id, f.category, f.title, f.url, f.note, f.added_by, f.added_name, f.created_at, p.name AS project_name FROM files f JOIN projects p ON p.id=f.project_id WHERE f.client_email=? AND f.deleted_at IS NULL ORDER BY f.created_at DESC LIMIT 400").bind(em).all()).results;
    const delivered = (await D.prepare("SELECT d.id, d.project_id, d.label, d.is_final, d.title, d.url, d.status, d.created_at, t.ref, t.title AS task_title, p.name AS project_name FROM deliverables d JOIN tasks t ON t.id=d.task_id JOIN projects p ON p.id=d.project_id WHERE d.client_email=? ORDER BY d.created_at DESC LIMIT 400").bind(em).all()).results;
    const invoices = await workBadges(D, (await D.prepare("SELECT i.*, p.name AS project_name FROM invoices i LEFT JOIN projects p ON p.id=i.project_id WHERE i.client_email=? ORDER BY COALESCE((SELECT MAX(json_extract(value,'$.date')) FROM json_each(i.payments)), i.issue_date) DESC, i.created_at DESC LIMIT 100").bind(em).all()).results.map(x => parseI(x)));
    const activity = (await D.prepare("SELECT a.*, t.ref AS task_ref, p.name AS project_name FROM activity a LEFT JOIN tasks t ON t.id=a.task_id LEFT JOIN projects p ON p.id=a.project_id WHERE a.client_email=? ORDER BY a.id DESC LIMIT 250").bind(em).all()).results.map(parseA);
    const sends = (await D.prepare("SELECT channel, status, COUNT(*) AS n FROM notify_log WHERE recipient=? GROUP BY channel, status").bind(em).all()).results;
    const P = await prefsOf(D, em);
    const ag = await agreementOf(D, em), credits = (await D.prepare("SELECT * FROM credits WHERE email=? ORDER BY created_at DESC LIMIT 60").bind(em).all()).results;
    return json({ ok: true, client: cr, credits, credit: await creditOf(D, em), agreement: ag ? { ...ag.terms, carry: ag.carry, use: await usageOf(D, em, cycleOf(ag)) } : null, account: !!u0, files, delivered, brand: await brandOf(D, em), today: today(), user: { name: u.name, email: u.email, role: u.role || "customer", clientSince: u.clientSince || null, clientVia: u.clientVia || null, lang: u.lang || "ar", created: u.created || u.createdAt || null, google: !!u.google, log: (u.log || []).slice(-20) },
      projects, tasks, invoices, activity, sends, prefs: { email_cats: P.email_cats, wa_cats: P.wa_cats, consent: P.consent, wa_phone: P.wa_phone ? "+" + P.wa_phone.replace(/\d(?=\d{4})/g, "•") : "", wa_consent_at: P.wa_consent_at, wa_withdrawn_at: P.wa_withdrawn_at } });
  }
  if (q.get("view") === "notify") {
    const inbox = (await D.prepare("SELECT * FROM notifications WHERE recipient='studio' ORDER BY id DESC LIMIT 60").all()).results.map(parseA);
    const where = [], args = [];
    if (["email","whatsapp","push","telegram"].includes(q.get("channel"))) { where.push("channel=?"); args.push(q.get("channel")); }
    if (["sent","failed","retry","skipped"].includes(q.get("status"))) { where.push("status=?"); args.push(q.get("status")); }
    const log = (await D.prepare(`SELECT id, at, channel, recipient, target, kind, status, attempts, error, next_try_at, delivery, (channel='email' AND payload IS NOT NULL) AS view FROM notify_log ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY id DESC LIMIT 200`).bind(...args).all()).results;
    const stats = (await D.prepare("SELECT channel, status, COUNT(*) AS n FROM notify_log WHERE at>=? GROUP BY channel, status").bind(new Date(Date.now() - 30 * 864e5).toISOString()).all()).results;
    const cfg = await waConfig(env);
    const scheduled = (await D.prepare("SELECT id, at, recipient, kind, t, extra FROM scheduled_sends WHERE sent_at IS NULL AND cancelled_at IS NULL ORDER BY at LIMIT 50").all()).results
      .map(r => { let t = {}, x = {}; try { t = JSON.parse(r.t); x = JSON.parse(r.extra); } catch {} return { id: r.id, at: r.at, recipient: r.recipient, kind: r.kind, title: t.title || x.no || "", ch: x.ch || null }; });
    const pending = (await D.prepare("SELECT id, rule, recipient, kind, title, sub, created_at FROM pending_sends WHERE done_at IS NULL ORDER BY id LIMIT 50").all()).results;
    const upcoming = ((await runRules(env, D, true, true)) || {}).sent || [];
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    return json({ ok: true, inbox, unread: (await D.prepare("SELECT COUNT(*) AS n FROM notifications WHERE recipient='studio' AND read_at IS NULL").first()).n, log, stats, scheduled, pending, upcoming,
      sent30: (await D.prepare("SELECT COUNT(*) AS n FROM notify_log WHERE at>=? AND status='sent'").bind(since).first()).n, retry: (await D.prepare("SELECT COUNT(*) AS n FROM notify_log WHERE status IN ('failed','retry')").first()).n,
      clientNames: Object.fromEntries((await D.prepare("SELECT email, name FROM clients").all()).results.map(c => [c.email, c.name])),
      consents: (await D.prepare("SELECT COUNT(*) AS n FROM notify_prefs WHERE wa_consent_at IS NOT NULL AND wa_withdrawn_at IS NULL").first()).n,
      wa: { config: cfg, ready: waReady(env, cfg), secrets: { token: !!env.WHATSAPP_TOKEN, phoneId: !!env.WHATSAPP_PHONE_ID, appSecret: !!env.WHATSAPP_APP_SECRET, verifyToken: !!env.WHATSAPP_VERIFY_TOKEN } },
      email: { ready: !!env.RESEND_API_KEY }, webhook: SITE + "/api/whatsapp", goBase: SITE + "/go/",
      tg: { token: !!tgTok(env), clients: await tgConf(env).then(c => c ? { bot: c.bot, at: c.at } : null), linked: (await D.prepare("SELECT COUNT(*) AS n FROM tg_links").first()).n },
      push: { devices: (await D.prepare("SELECT COUNT(*) AS n FROM push_subs").first()).n, clients: (await D.prepare("SELECT COUNT(DISTINCT email) AS n FROM push_subs").first()).n } });
  }
  if (q.get("space")) { const p = parseP(await D.prepare("SELECT * FROM projects WHERE id=?").bind(q.get("space")).first()); if (!p) return json({ ok: false }, 404);
    const recurring = (await D.prepare("SELECT * FROM recurring WHERE project_id=? ORDER BY active DESC, next_run").bind(p.id).all()).results;
    const sentReports = (await D.prepare("SELECT k, v FROM meta WHERE k LIKE ?").bind("rep:" + p.id + ":%").all()).results.map(r => ({ month: r.k.split(":").pop(), at: r.v }));
    return json({ ok: true, project: p, quota_used: await quotaUse(D, p.id), recurring, sentReports, ...(await spaceOf(D, p.id)) }); }
  if (q.get("report") || q.get("reportDoc")) { const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(q.get("report") || q.get("reportDoc"), 40)).first(); if (!p) return json({ ok: false }, 404);
    const month = isMonth(q.get("month")) ? q.get("month") : monthOf(now()), R = await monthReport(D, p, month), u = (await userOf(env, p.client_email)) || { name: "" };
    return q.get("reportDoc") ? htmlRes(reportPage(R, u, q.get("lang") === "en" ? "en" : q.get("lang") === "ar" ? "ar" : (u.lang === "en" ? "en" : "ar"))) : json({ ok: true, report: R }); }
  let activity = [], deliverables = [], comments = [];
  if (q.get("task")) { const t = await D.prepare("SELECT id FROM tasks WHERE ref=?").bind(q.get("task")).first();
    if (t) { activity = (await D.prepare("SELECT * FROM activity WHERE task_id=? ORDER BY id DESC LIMIT 80").bind(t.id).all()).results.map(parseA); deliverables = await deliverablesOf(D, t.id); comments = await commentsOf(D, "task", t.id); } }
  const clients = await clientsList(env);
  const inboxUnread = (await D.prepare("SELECT COUNT(*) AS n FROM notifications WHERE recipient='studio' AND read_at IS NULL").first()).n;
  const pending = (await D.prepare("SELECT id, rule, recipient, kind, title, sub, created_at FROM pending_sends WHERE done_at IS NULL ORDER BY id LIMIT 50").all()).results;   // "ask me first" messages, for Today
  return json({ ok: true, tasks, projects, clients, agreements: await agreementsAll(D), activity, deliverables, comments, inboxUnread, pending, today: today() });
}

export async function adminPost(ctx, d){
  const { env, request } = ctx;
  const D = await db(env); if (!D) return json({ ok: false, error: "db" }, 503);
  const at = now(), studio = { actor: "studio", actor_name: "Eyeblink Studio" };
  if (d.action === "recurring") {
    const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.project_id, 40)).first(); if (!p) return json({ ok: false, error: "project" }, 404);
    const title = clip(d.title, 120); if (!title) return json({ ok: false, error: "title" }, 400);
    const every = d.every === "week" ? "week" : "month", dow = Math.max(0, Math.min(6, parseInt(d.dow) || 0)), dom = Math.max(1, Math.min(28, parseInt(d.dom) || 1)), dueDays = Math.max(0, Math.min(90, parseInt(d.due_days) || 5));
    const f = [title, clip(d.type, 60), clip(d.description, 3000), every, every === "week" ? dow : null, every === "month" ? dom : null, dueDays, d.active === false ? 0 : 1];
    if (d.id) {
      const r = await D.prepare("SELECT * FROM recurring WHERE id=?").bind(clip(d.id, 40)).first(); if (!r) return json({ ok: false }, 404);
      const nx = (r.every !== every || r.dow !== f[4] || r.dom !== f[5] || isDate(d.start)) ? firstRun(isDate(d.start) ? d.start : today(), every, dow, dom) : r.next_run;
      await D.prepare("UPDATE recurring SET title=?, type=?, description=?, every=?, dow=?, dom=?, due_days=?, active=?, next_run=?, updated_at=? WHERE id=?").bind(...f, nx, at, r.id).run();
      return json({ ok: true, id: r.id, next_run: nx });
    }
    const id = "r_" + randHex(6), nx = firstRun(d.start, every, dow, dom);
    await D.prepare("INSERT INTO recurring (id, project_id, client_email, title, type, description, every, dow, dom, due_days, active, next_run, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id, p.id, p.client_email, ...f, nx, at, at).run();
    await act(D, { ...studio, client_email: p.client_email, project_id: p.id, kind: "recurring_added", data: { title, every } });
    return json({ ok: true, id, next_run: nx });
  }
  if (d.action === "recurringDelete") { await D.prepare("DELETE FROM recurring WHERE id=?").bind(clip(d.id, 40)).run(); return json({ ok: true }); }
  if (d.action === "recurringRun") { const r = await D.prepare("SELECT * FROM recurring WHERE id=?").bind(clip(d.id, 40)).first(); if (!r) return json({ ok: false }, 404);
    const ref = await runRecurring(ctx, env, D, r, today()); if (!ref) return json({ ok: false, error: "project closed" }, 409); return json({ ok: true, ref }); }
  if (d.action === "sendReport") { const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.project, 40)).first(); if (!p) return json({ ok: false }, 404);
    const month = isMonth(d.month) ? d.month : prevMonth(); await sendReport(ctx, env, D, p, month); return json({ ok: true, month }); }
  if (d.action === "invoice") {
    const email = clip(d.client_email, 254).toLowerCase(), u = await userOf(env, email); if (!u && !(await clientRow(D, email))) return json({ ok: false, error: "no account" }, 404);
    const items = cleanItems(d.items); if (!items.length) return json({ ok: false, error: "items" }, 400);
    const PN = Object.fromEntries((await D.prepare("SELECT id, name FROM projects WHERE client_email=?").bind(email).all()).results.map(p => [p.id, p.name]));
    for (const i of items) { if (!PN[i.project]) i.project = ""; i.pname = i.project ? PN[i.project] : ""; if (!i.project) { delete i.project; delete i.pname; } }
    const ids = [...new Set(items.map(i => i.project).filter(Boolean))], scope = d.scope === "all" ? "all" : ids;
    const pid = d.scope !== "all" && ids.length === 1 ? ids[0] : (d.project_id && PN[d.project_id] && !ids.length ? clip(d.project_id, 40) : null);
    const cur = clip(d.currency, 8) || "$", disc = Math.max(0, money(d.discount)), sub = money(items.reduce((a, i) => a + i.unit * i.qty, 0)), total = Math.max(0, money(sub - disc));
    const issue = isDate(d.issue_date) ? d.issue_date : today(), due = isDate(d.due_date) ? d.due_date : null;
    if (due && due < issue) return json({ ok: false, error: "due" }, 400);
    const title = clip(d.title, 140), period = clip(d.period, 60), note = clip(d.note, 2000);
    if (d.id) {
      const x = await invoiceOf(D, d.id); if (!x) return json({ ok: false }, 404);
      if (x.status === "cancelled" || x.status === "refunded") return json({ ok: false, error: "state" }, 409);
      if (total + 0.009 < x.paid) return json({ ok: false, error: "below paid" }, 400);
      const no2 = clip(String(d.no || "").trim(), 40);   // a corrected number (one no other invoice carries)
      if (no2 && no2 !== x.no) { if (await D.prepare("SELECT 1 FROM invoices WHERE no=? AND id<>?").bind(no2, x.id).first()) return json({ ok: false, error: "no taken" }, 409);
        await D.batch([D.prepare("UPDATE invoices SET no=? WHERE id=?").bind(no2, x.id), D.prepare("UPDATE credits SET note=? WHERE invoice_id=?").bind(no2, x.id)]); }
      const st = x.paid > 0 ? (x.paid + 0.009 >= total ? "paid" : "partial") : "pending";
      await D.prepare("UPDATE invoices SET client_email=?, project_id=?, title=?, period=?, items=?, currency=?, discount=?, total=?, status=?, issue_date=?, due_date=?, note=?, reminded_at=CASE WHEN due_date IS ? THEN reminded_at ELSE NULL END, updated_at=? WHERE id=?")
        .bind(email, pid, title, period, JSON.stringify(items), cur, disc, total, st, issue, due, note, due, at, x.id).run();
      await D.prepare("UPDATE invoices SET scope=? WHERE id=?").bind(JSON.stringify(scope), x.id).run();
      await act(D, { ...studio, client_email: email, project_id: pid, kind: "invoice_updated", data: { no: x.no, total, cur } });
      if (d.send) { await D.prepare("UPDATE invoices SET sent_at=? WHERE id=?").bind(at, x.id).run(); later(ctx, invoiceMail(env, await invoiceOf(D, x.id), "invoice", ctx)); }
      return json({ ok: true, id: x.id, no: x.no });
    }
    const imp = d.imported && typeof d.imported === "object" && /^imp:[a-f0-9]{16}$/.test(d.imported.key || "") ? { key: d.imported.key, no: clip(String(d.imported.no || "").trim(), 40) } : null;
    if (imp && !imp.no) return json({ ok: false, error: "no" }, 400);
    if (imp && (await D.prepare("SELECT 1 FROM invoices WHERE no=?").bind(imp.no).first())) return json({ ok: false, error: "no taken" }, 409);
    if (imp) d.send = false;
    const n = imp ? { no: imp.no } : await newInvoice(env, "bill", total), id = "i_" + randHex(6);
    await D.prepare("INSERT INTO invoices (id, no, client_email, project_id, title, period, items, currency, discount, total, paid, refunded, status, issue_date, due_date, note, payments, sent_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,0,0,'pending',?,?,?,'[]',?,?,?)")
      .bind(id, n.no, email, pid, title, period, JSON.stringify(items), cur, disc, total, issue, due, note, d.send ? at : null, at, at).run();
    await D.prepare("UPDATE invoices SET scope=? WHERE id=?").bind(JSON.stringify(scope), id).run();
    if (imp) await D.prepare("UPDATE invoices SET source=?, sent_at=? WHERE id=?").bind(JSON.stringify({ pdf: imp.key }), issue + "T12:00:00.000Z", id).run();   // already sent, back then
    // built from the work: the tasks and package months it covers can never be billed again; the annex lists the work inside the package
    const L = d.links && typeof d.links === "object" ? d.links : {}, tids = (Array.isArray(L.tasks) ? L.tasks : []).map(x => clip(x, 40)).slice(0, 400), months = (Array.isArray(L.months) ? L.months : []).filter(m => /^\d{4}-\d{2}$/.test(m)).slice(0, 60);
    for (const tid of tids) await D.prepare("UPDATE tasks SET invoice_id=? WHERE id=? AND client_email=? AND invoice_id IS NULL").bind(id, tid, email).run();
    for (const m of months) await D.prepare("INSERT OR IGNORE INTO pkg_billed (email, month, invoice_id) VALUES (?,?,?)").bind(email, m, id).run();
    const pk = (Array.isArray(L.pkg) ? L.pkg : []).slice(0, 24).map(x => ({ month: String(x && x.month || ""), amount: amt(x && x.amount), kind: x && x.kind === "over" ? "over" : "pkg" })).filter(x => /^\d{4}-\d{2}$/.test(x.month) && x.amount > 0);
    for (const x of pk) await D.prepare("INSERT INTO pkg_pay (invoice_id, email, month, amount, kind, created_at) VALUES (?,?,?,?,?,?)").bind(id, email, x.month, x.amount, x.kind, at).run();
    const annex = (Array.isArray(d.annex) ? d.annex : []).slice(0, 40).map(g => ({ k: clip(g.k, 80), items: (Array.isArray(g.items) ? g.items : []).slice(0, 200).map(x => x && typeof x === "object" ? { t: clip(x.t, 140), d: isDate(x.d) ? x.d : "" } : clip(x, 140)).filter(x => x && (x.t || typeof x === "string")) })).filter(g => g.items.length);
    let credit = Math.min(amt(d.credit), await creditOf(D, email), total); credit = credit > 0.009 ? amt(credit) : 0;
    await D.prepare("UPDATE invoices SET annex=?, links=? WHERE id=?").bind(annex.length ? JSON.stringify(annex) : null, JSON.stringify({ tasks: tids, months, pkg: pk, credit, cover: await coverOf(D, email, L.cover), extra: extraOf(L.extra) }), id).run();
    const pays0 = [], rc = d.received && typeof d.received === "object" ? d.received : null, rest = amt(total - credit);
    if (credit) { const en0 = u && u.lang === "en";
      await D.prepare("INSERT INTO credits (id, email, amount, currency, method, note, date, invoice_id, created_at) VALUES (?,?,?,?,?,?,?,?,?)").bind("cr_" + randHex(6), email, -credit, cur, "invoice", n.no, issue, id, at).run();
      pays0.push({ amount: credit, method: en0 ? "From your prepaid credit" : "من الرصيد المقدّم", credit: true, date: issue, at }); }
    if (rc && rest > 0.009) pays0.push({ amount: rest, method: clip(rc.method, 80), date: isDate(rc.date) ? rc.date : issue, note: "", at });
    if (pays0.length) { const paid0 = amt(pays0.reduce((a, p) => a + p.amount, 0));
      await D.prepare("UPDATE invoices SET paid=?, status=?, payments=? WHERE id=?").bind(paid0, paid0 + 0.009 >= total ? "paid" : "partial", JSON.stringify(pays0), id).run(); }
    await act(D, { ...studio, client_email: email, project_id: pid, kind: "invoice_issued", data: { no: n.no, total, cur, sent: !!d.send } });
    if (d.send) later(ctx, invoiceMail(env, await invoiceOf(D, id), "invoice", ctx));
    return json({ ok: true, id, no: n.no });
  }
  if (["invoicePay","invoiceUnpay","invoiceStatus","invoiceSend","invoiceRemind","invoiceDelete"].includes(d.action)) {
    const x = await invoiceOf(D, d.id); if (!x) return json({ ok: false }, 404);
    const save = async (patch, kind, data) => {
      const y = { ...x, ...patch }; await D.prepare("UPDATE invoices SET paid=?, refunded=?, status=?, payments=?, sent_at=?, updated_at=? WHERE id=?").bind(money(y.paid), money(y.refunded), y.status, JSON.stringify(y.payments), y.sent_at || null, at, x.id).run();
      await act(D, { ...studio, client_email: x.client_email, project_id: x.project_id, kind, data: { no: x.no, ...data } });
      return invoiceOf(D, x.id);
    };
    const byPaid = (paid) => paid > 0 ? (paid + 0.009 >= x.total ? "paid" : "partial") : "pending";
    if (d.action === "invoicePay") {
      if (x.status === "cancelled" || x.status === "refunded") return json({ ok: false, error: "state" }, 409);
      const amt = money(d.amount); if (amt <= 0) return json({ ok: false, error: "amount" }, 400); if (amt > x.balance + 0.009) return json({ ok: false, error: "too much" }, 400);
      const pay = { amount: amt, method: clip(d.method, 80), date: isDate(d.date) ? d.date : today(), note: clip(d.note, 300), at };
      const paid = money(x.paid + amt), y = await save({ paid, payments: x.payments.concat([pay]), status: byPaid(paid) }, "invoice_paid", { amount: amt, cur: x.currency });
      if (y.sent_at) later(ctx, invoiceMail(env, y, "invoicePaid", ctx));
      return json({ ok: true, status: y.state, balance: y.balance });
    }
    if (d.action === "invoiceUnpay") {
      const i = +d.index; if (!x.payments[i]) return json({ ok: false }, 404); if (x.status === "refunded") return json({ ok: false, error: "state" }, 409);
      const pays = x.payments.filter((_, k) => k !== i), paid = money(pays.reduce((a, p) => a + p.amount, 0));
      const y = await save({ paid, payments: pays, status: x.status === "cancelled" ? "cancelled" : byPaid(paid) }, "invoice_payment_removed", { amount: x.payments[i].amount, cur: x.currency });
      return json({ ok: true, status: y.state });
    }
    if (d.action === "invoiceStatus") {
      if (d.status === "cancelled") { const cash = x.payments.filter(p => !p.credit).reduce((a, p) => a + p.amount, 0); if (cash > 0) return json({ ok: false, error: "paid" }, 409);
        await releaseInvoice(D, x.id); const y = await save({ status: "cancelled", paid: 0, payments: [] }, "invoice_status", { to: "cancelled" }); return json({ ok: true, status: y.state }); }
      if (d.status === "refunded") { if (x.paid <= 0) return json({ ok: false, error: "nothing paid" }, 409); const amt = d.amount !== undefined && d.amount !== "" ? money(d.amount) : x.paid; if (amt <= 0 || amt > x.paid + 0.009) return json({ ok: false, error: "amount" }, 400);
        const y = await save({ status: "refunded", refunded: amt }, "invoice_status", { to: "refunded", amount: amt, cur: x.currency }); return json({ ok: true, status: y.state }); }
      if (d.status === "reopen") { if (x.status !== "cancelled" && x.status !== "refunded") return json({ ok: false, error: "state" }, 409); const y = await save({ status: byPaid(x.paid), refunded: 0 }, "invoice_status", { to: "reopened" }); return json({ ok: true, status: y.state }); }
      return json({ ok: false }, 400);
    }
    if (d.action === "invoiceRemind") { if (!["pending","partial"].includes(x.status) || !x.sent_at) return json({ ok: false, error: "state" }, 409);
      await D.prepare("UPDATE invoices SET reminded_at=? WHERE id=?").bind(at, x.id).run();
      await act(D, { ...studio, client_email: x.client_email, project_id: x.project_id, kind: "invoice_reminded", data: { no: x.no } });
      later(ctx, invoiceMail(env, x, "invoiceDue", ctx)); return json({ ok: true, scheduled: !!(ctx.notify && ctx.notify.at) }); }
    if (d.action === "invoiceSend") { if (x.status === "cancelled") return json({ ok: false, error: "state" }, 409); const y = await save({ sent_at: x.sent_at || at }, "invoice_sent", {}); later(ctx, invoiceMail(env, y, y.status === "paid" ? "invoicePaid" : "invoice", ctx)); return json({ ok: true }); }
    if (d.action === "invoiceDelete") { if (x.sent_at || x.payments.some(p => !p.credit)) return json({ ok: false, error: "sent" }, 409); await releaseInvoice(D, x.id); await D.prepare("DELETE FROM invoices WHERE id=?").bind(x.id).run(); return json({ ok: true }); }
  }
  if (d.action === "notifyPreview") {   // the send sheet: the exact e-mail, the WhatsApp text to copy, and which channels reach this client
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
  if (d.action === "reportCfgGet" || d.action === "reportCfgSave") {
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
  if (d.action === "reportBuild") {   // "send a report now": from the day after the last one (or the last 30 days) to today
    const email = clip(d.email, 254).toLowerCase(), c = rcfgOf(await D.prepare("SELECT * FROM report_cfg WHERE email=?").bind(email).first(), email), td = gulf().toISOString().slice(0, 10);
    const from = isDate(d.from) ? d.from : c.last_to ? dAdd(c.last_to, 1) : dAdd(td, -30), to = isDate(d.to) ? d.to : td;
    if (from > to) return json({ ok: false, error: "range" }, 400);
    const r = await makeReport(env, D, email, from, to, c); return json({ ok: true, id: r.id });
  }
  if (d.action === "reportSend") { const r = await D.prepare("SELECT * FROM client_reports WHERE id=?").bind(clip(d.id, 20)).first(); if (!r) return json({ ok: false }, 404);
    const A = await reportArgs(env, D, r);
    await D.prepare("UPDATE report_cfg SET last_to=? WHERE email=? AND (last_to IS NULL OR last_to<?)").bind(r.to_d, r.email, r.to_d).run();
    later(ctx, tellAdmin(ctx, env, A.t, "periodReport", A.extra)); return json({ ok: true, scheduled: !!(ctx.notify && ctx.notify.at) }); }
  if (d.action === "rulesGet") return json({ ok: true, ...(await rulesOf(env)), defaults: RULES });
  if (d.action === "rulesSave") {
    const cur = await rulesOf(env), r = d.rules || {}, q = d.quiet || {}, rules = {};
    for (const k in RULES) { const v = r[k] || cur.rules[k]; rules[k] = { mode: String(v.mode || ""), days: parseInt(v.days) }; }
    await env.EB.put("rules", JSON.stringify({ rules, quiet: { from: parseInt(q.from ?? cur.quiet.from), to: parseInt(q.to ?? cur.quiet.to), fri: q.fri !== undefined ? !!q.fri : cur.quiet.fri }, digest: { ...cur.digest, ...(d.digest || {}) } }));
    return json({ ok: true, ...(await rulesOf(env)) });   // read back through the same checks
  }
  if (d.action === "rulesRun") return json({ ok: true, ...(await runRules(env, D, true)) });   // "check now", outside the hour and the quiet hours
  if (d.action === "pendingSend" || d.action === "pendingSkip") {
    const p = await D.prepare("SELECT * FROM pending_sends WHERE id=? AND done_at IS NULL").bind(+d.id || 0).first(); if (!p) return json({ ok: false, error: "gone" }, 404);
    await D.prepare("UPDATE pending_sends SET done_at=?, outcome=? WHERE id=?").bind(at, d.action === "pendingSend" ? "sent" : "skipped", p.id).run();
    await D.prepare("UPDATE rule_log SET outcome=?, at=? WHERE rule=? AND key=?").bind(d.action === "pendingSend" ? "sent" : "skipped", at, p.rule, p.key).run();
    if (d.action === "pendingSend") later(ctx, tellAdmin(ctx, env, JSON.parse(p.t), p.kind, JSON.parse(p.extra)));
    return json({ ok: true, scheduled: !!(ctx.notify && ctx.notify.at) });
  }
  if (d.action === "logView") { const r = await D.prepare("SELECT channel, payload FROM notify_log WHERE id=?").bind(+d.id || 0).first(); let p = null; try { p = JSON.parse(r && r.payload || "null"); } catch {}
    return p && p.html ? json({ ok: true, subject: p.subject, html: p.html }) : json({ ok: false, error: "gone" }, 404); }
  if (d.action === "scheduledNow") { const r = await D.prepare("SELECT * FROM scheduled_sends WHERE id=? AND sent_at IS NULL AND cancelled_at IS NULL").bind(+d.id || 0).first(); if (!r) return json({ ok: false, error: "gone" }, 404);
    await D.prepare("UPDATE scheduled_sends SET sent_at=? WHERE id=?").bind(at, r.id).run(); later(ctx, tellClient(env, JSON.parse(r.t), r.kind, JSON.parse(r.extra))); return json({ ok: true }); }
  if (d.action === "tplPreview") { const m = tplSample(clip(d.kind, 20), d.lang === "en" ? "en" : "ar"); return m ? json({ ok: true, ...m }) : json({ ok: false }, 400); }
  if (d.action === "digestPreview") { const m = digestMail(await digestData(env, D)); return json({ ok: true, ...m }); }
  if (d.action === "digestNow") return json({ ok: true, ...(await runDigest(env, D, true)) });
  if (d.action === "scheduledCancel") { await D.prepare("UPDATE scheduled_sends SET cancelled_at=? WHERE id=? AND sent_at IS NULL").bind(at, +d.id || 0).run(); return json({ ok: true }); }
  if (d.action === "studioRead") {
    if (d.all) await D.prepare("UPDATE notifications SET read_at=? WHERE recipient='studio' AND read_at IS NULL").bind(at).run();
    else for (const id of (Array.isArray(d.ids) ? d.ids : []).slice(0, 100).map(Number).filter(Number.isInteger)) await D.prepare("UPDATE notifications SET read_at=? WHERE id=? AND recipient='studio'").bind(at, id).run();
    return json({ ok: true });
  }
  if (d.action === "retryNotif") {
    const r = await D.prepare("SELECT * FROM notify_log WHERE id=?").bind(+d.id || 0).first(); if (!r) return json({ ok: false }, 404);
    if (r.status === "sent") return json({ ok: true, already: true });
    const res = await retryRow(env, D, r); return json({ ok: !!res.ok, error: res.error || res.skip || null });
  }
  if (d.action === "waConfig") {
    const c = { enabled: !!d.enabled, template: clip(d.template, 120).toLowerCase().replace(/[^a-z0-9_]/g, "") || "eyeblink_update", langAr: clip(d.langAr, 10).replace(/[^A-Za-z_]/g, "") || "ar",
      langEn: clip(d.langEn, 10).replace(/[^A-Za-z_]/g, "") || "en", button: d.button !== false, version: /^v\d{2}\.0$/.test(d.version || "") ? d.version : "v25.0" };
    await env.EB.put("wa:config", JSON.stringify(c)); return json({ ok: true, config: c });
  }
  if (d.action === "waTest") {
    const ph = normPhone(d.phone); if (!ph) return json({ ok: false, error: "phone" }, 400);
    const cfg = await waConfig(env), lang = d.lang === "en" ? "en" : "ar";
    const r = await waSend(env, cfg, ph, lang, { name: "Eyeblink", text: lang === "en" ? "This is a test message from your Eyeblink Studio setup." : "هذه رسالة تجريبية من إعدادات Eyeblink Studio.", path: lang === "en" ? "en/w" : "w" });
    await logSend(D, { channel: "whatsapp", recipient: "studio", target: ph, kind: "test", status: r.ok ? "sent" : r.skip ? "skipped" : "failed", error: r.error || r.skip, provider_id: r.id });
    return json({ ok: !!r.ok, error: r.error || r.skip || null, id: r.id || null });
  }
  if (d.action === "project") {
    const email = clip(d.client_email, 254).toLowerCase(), u = await userOf(env, email), cr = await clientRow(D, email);
    if (!u && !(cr && cr.status !== "archived")) return json({ ok: false, error: "no account" }, 404);
    if (u && u.role !== "client") return json({ ok: false, error: "not client" }, 409);
    if (!cr) await ensureClients(D, [{ email, name: u.name }]);
    const name = clip(d.name, 140); if (!name) return json({ ok: false, error: "name" }, 400);
    const f = { name, description: clip(d.description, 4000), type: PTYPES.includes(d.type) ? d.type : "custom", status: ["active","paused","completed","archived"].includes(d.status) ? d.status : "active",
      services: JSON.stringify((Array.isArray(d.services) ? d.services : []).slice(0, 12).map(s => clip(s, 60)).filter(Boolean)),
      start_date: isDate(d.start_date) ? d.start_date : null, end_date: isDate(d.end_date) ? d.end_date : null, quota: Number.isFinite(+d.quota) && +d.quota > 0 ? Math.min(999, Math.round(+d.quota)) : null,
      drive_url: isUrl(clip(d.drive_url, 600)) ? clip(d.drive_url, 600) : null, auto_report: d.auto_report ? 1 : 0 };
    if (d.id) {
      const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.id, 40)).first(); if (!p) return json({ ok: false }, 404);
      await D.prepare("UPDATE projects SET client_email=?, name=?, description=?, type=?, status=?, services=?, start_date=?, end_date=?, quota=?, drive_url=?, auto_report=?, updated_at=? WHERE id=?")
        .bind(email, f.name, f.description, f.type, f.status, f.services, f.start_date, f.end_date, f.quota, f.drive_url, f.auto_report, at, p.id).run();
      await D.prepare("UPDATE projects SET cadence=? WHERE id=?").bind(cadenceOf(f.type, d.cadence), p.id).run();
      if (d.in_pkg !== undefined) await D.prepare("UPDATE projects SET in_pkg=? WHERE id=?").bind(d.in_pkg ? 1 : 0, p.id).run();
      await act(D, { ...studio, client_email: email, project_id: p.id, kind: "project_updated", data: { name: f.name, status: f.status } });
      return json({ ok: true, id: p.id });
    }
    const id = "p_" + randHex(6);
    await D.prepare("INSERT INTO projects (id, client_email, name, description, type, status, services, start_date, end_date, quota, drive_url, auto_report, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id, email, f.name, f.description, f.type, f.status, f.services, f.start_date, f.end_date, f.quota, f.drive_url, f.auto_report, at, at).run();
    await D.prepare("UPDATE projects SET cadence=? WHERE id=?").bind(cadenceOf(f.type, d.cadence), id).run();
    if (d.in_pkg !== undefined) await D.prepare("UPDATE projects SET in_pkg=? WHERE id=?").bind(d.in_pkg ? 1 : 0, id).run();
    await act(D, { ...studio, client_email: email, project_id: id, kind: "project_created", data: { name: f.name } });
    later(ctx, tellAdmin(ctx, env, { client_email: email }, "project", { id, name: f.name }));
    return json({ ok: true, id });
  }
  if (d.action === "tgSetup") {
    if (!tgTok(env)) return json({ ok: false, error: "no token" }, 409);
    const me = await tgApi(env, "getMe"); if (!me.ok) return json({ ok: false, error: me.description || "telegram" }, 502);
    if (d.off) { await tgApi(env, "deleteWebhook", {}); await env.EB.delete("tg:clients"); return json({ ok: true, off: true }); }
    const secret = randHex(16), hook = new URL(request.url).origin + "/api/work?tg=hook";
    const r = await tgApi(env, "setWebhook", { url: hook, secret_token: secret, allowed_updates: ["message"], drop_pending_updates: true });
    if (!r.ok) return json({ ok: false, error: r.description || "webhook" }, 502);
    await env.EB.put("tg:clients", JSON.stringify({ bot: me.result.username, secret, at }));
    return json({ ok: true, bot: me.result.username, hook });
  }
  // the studio fills in or corrects a client's brand library (the same rules as the client's own save)
  if (d.action === "brandSave") {
    const em = clip(d.email, 254).toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return json({ ok: false, error: "email" }, 400);
    const hex = /^#[0-9a-f]{6}$/i;
    const colors = (Array.isArray(d.colors) ? d.colors : []).slice(0, 24).map(c => ({ name: clip(c && c.name, 40), hex: String(c && c.hex || "").trim().toUpperCase() })).filter(c => hex.test(c.hex));
    const fonts = (Array.isArray(d.fonts) ? d.fonts : []).slice(0, 12).map(f => ({ name: clip(f && f.name, 60), use: clip(f && f.use, 60) })).filter(f => f.name);
    await D.prepare("INSERT INTO brand_kits (email, colors, fonts, style, music, updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET colors=excluded.colors, fonts=excluded.fonts, style=excluded.style, music=excluded.music, updated_at=excluded.updated_at")
      .bind(em, JSON.stringify(colors), JSON.stringify(fonts), clip(d.style, 1500), clip(d.music, 1500), now()).run();
    return json({ ok: true, brand: await brandOf(D, em) });
  }
  if (d.action === "brandAssetDel") {
    const a = await D.prepare("SELECT * FROM brand_assets WHERE id=? AND deleted_at IS NULL").bind(clip(d.id, 40)).first(); if (!a) return json({ ok: false }, 404);
    await D.prepare("UPDATE brand_assets SET deleted_at=? WHERE id=?").bind(now(), a.id).run();
    if (env.R2) await env.R2.delete(a.key).catch(() => {});
    return json({ ok: true });
  }
  if (d.action === "clientAvatar") {   // the studio sets or removes a client's photo (the same photo the client sets on their account page)
    const email = clip(d.email, 254).toLowerCase(); if (!isEmail(email)) return json({ ok: false, error: "email" }, 400);
    if (!(await userOf(env, email)) && !(await clientRow(D, email))) return json({ ok: false, error: "client" }, 404);
    const r = await setAvatar(env, email, d.data || null); return json(r, r.ok ? 200 : 400);
  }
  if (d.action === "clientSave") {
    const email = clip(d.email, 254).toLowerCase(); if (!isEmail(email)) return json({ ok: false, error: "email" }, 400);
    const name = clip(d.name, 120), old = await clientRow(D, email), u = await userOf(env, email);
    if (!old && !name && !u) return json({ ok: false, error: "name" }, 400);
    // the photo is set on its own (clientAvatar); a save without logo_url keeps it
    const logo = clip(d.logo_url, 600), f = { name: name || (old && old.name) || (u && u.name) || "", company: clip(d.company, 120), phone: clip(d.phone, 40), logo_url: d.logo_url === undefined ? ((old && old.logo_url) || (u && u.pic) || null) : (isUrl(logo) || logo.startsWith("/api/media/") ? logo : null), notes: clip(d.notes, 4000),
      status: CSTATUS.includes(d.status) ? d.status : (old ? old.status : "active") };
    if (old) await D.prepare("UPDATE clients SET name=?, company=?, phone=?, logo_url=?, notes=?, status=?, archived_at=?, updated_at=? WHERE id=?")
      .bind(f.name, f.company, f.phone, f.logo_url, f.notes, f.status, f.status === "archived" ? (old.archived_at || at) : null, at, old.id).run();
    else await D.prepare("INSERT INTO clients (id, email, name, company, phone, logo_url, notes, status, created_at, updated_at, archived_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .bind("c_" + randHex(6), email, f.name, f.company, f.phone, f.logo_url, f.notes, f.status, at, at, f.status === "archived" ? at : null).run();
    if (u && f.name && u.name !== f.name) { u.name = f.name; await env.EB.put("user:" + u.email, JSON.stringify(u)); }   // their account carries the same name
    await act(D, { ...studio, client_email: email, kind: old ? "client_updated" : "client_added", data: { name: f.name } });
    return json({ ok: true, id: (await clientRow(D, email)).id, account: !!u, role: u ? (u.role === "client" ? "client" : "customer") : null });
  }
  if (d.action === "purgePreview") {
    if (d.project) { const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.project, 40)).first(); if (!p) return json({ ok: false }, 404);
      const n = async (sql) => ((await D.prepare(sql).bind(p.id).first()) || {}).n || 0;
      return json({ ok: true, project: { name: p.name, tasks: await n("SELECT COUNT(*) AS n FROM tasks WHERE project_id=?"), deliverables: await n("SELECT COUNT(*) AS n FROM deliverables WHERE project_id=?"),
        files: await n("SELECT COUNT(*) AS n FROM files WHERE project_id=?"), invoices: await n("SELECT COUNT(*) AS n FROM invoices WHERE project_id=?") } }); }
    const list = [].concat(d.emails || d.email || []).slice(0, 50).map(e => clip(e, 254).toLowerCase()).filter(Boolean), out = {};
    for (const e of list) out[e] = await purgeCounts(env, D, e);
    return json({ ok: true, counts: out });
  }
  if (d.action === "clientPurge") {   // permanent: the panel asks for the e-mail typed back (one) or the count (several)
    if (d.confirm !== true) return json({ ok: false, error: "confirm" }, 400);
    const list = [].concat(d.emails || []).slice(0, 50).map(e => clip(e, 254).toLowerCase()).filter(e => /@/.test(e));
    for (const e of list) await purgeClient(env, D, e);
    return json({ ok: true, deleted: list.length });
  }
  if (d.action === "projectPurge") {
    const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.id, 40)).first(); if (!p) return json({ ok: false }, 404);
    if (d.mode === "archive") { await D.prepare("UPDATE projects SET status='archived', updated_at=? WHERE id=?").bind(at, p.id).run(); await act(D, { ...studio, client_email: p.client_email, project_id: p.id, kind: "project_archived", data: { name: p.name } }); return json({ ok: true }); }
    if (d.confirm !== true) return json({ ok: false, error: "confirm" }, 400);
    const n = await purgeProject(env, D, p.id); await act(D, { ...studio, client_email: p.client_email, kind: "project_deleted", data: { name: p.name, tasks: n } });
    return json({ ok: true });
  }
  if (d.action === "clientArchive") {
    const c = await clientRow(D, clip(d.email, 254)); if (!c) return json({ ok: false }, 404);
    const arch = d.archive !== false;
    await D.prepare("UPDATE clients SET status=?, archived_at=?, updated_at=? WHERE id=?").bind(arch ? "archived" : "active", arch ? at : null, at, c.id).run();
    await act(D, { ...studio, client_email: c.email, kind: arch ? "client_archived" : "client_restored", data: { name: c.name } });
    return json({ ok: true });
  }
  // a task's name, or the name of one delivered version (empty: the version shows the task's name again)
  if (d.action === "taskRename") { const title = clip(String(d.title || "").trim(), 140);
    if (d.deliverable) { const r = await D.prepare("UPDATE deliverables SET title=? WHERE id=?").bind(title, clip(d.deliverable, 40)).run(); return json({ ok: !!r.meta.changes }, r.meta.changes ? 200 : 404); }
    if (!title) return json({ ok: false, error: "title" }, 400);
    const r = await D.prepare("UPDATE tasks SET title=?, updated_at=? WHERE ref=?").bind(title, at, clip(d.task, 20)).run(); return json({ ok: !!r.meta.changes }, r.meta.changes ? 200 : 404); }
  // the work an invoice covers, after it was made: list what is linked and what could be, add or remove links (the amount stays)
  if (d.action === "invoiceCover") { const x = await invoiceOf(D, d.id); if (!x) return json({ ok: false }, 404);
    const add = (Array.isArray(d.add) ? d.add : []).map(v => clip(v, 40)).slice(0, 200), rem = (Array.isArray(d.remove) ? d.remove : []).map(v => clip(v, 40)).slice(0, 200);
    for (const t of add) await D.prepare("UPDATE tasks SET invoice_id=? WHERE id=? AND client_email=? AND invoice_id IS NULL").bind(x.id, t, x.client_email).run();
    for (const t of rem) await D.prepare("UPDATE tasks SET invoice_id=NULL WHERE id=? AND invoice_id=?").bind(t, x.id).run();
    const Q = "SELECT k.id, k.title, k.status, k.completed_at, p.name AS pname, p.single FROM tasks k JOIN projects p ON p.id=k.project_id WHERE ";
    const pick = r => ({ id: r.id, title: r.title, pname: r.single ? "أعمال منفردة" : r.pname, done: r.status === "completed", date: String(r.completed_at || "").slice(0, 10) });
    let LX = {}; try { LX = (typeof x.links === "string" ? JSON.parse(x.links || "{}") : x.links) || {}; } catch {}
    if (Array.isArray(d.extra)) { LX.extra = extraOf(d.extra); await D.prepare("UPDATE invoices SET links=? WHERE id=?").bind(JSON.stringify(LX), x.id).run(); }
    return json({ ok: true, extra: extraOf(LX.extra) || [], linked: (await D.prepare(Q + "k.invoice_id=? ORDER BY k.created_at").bind(x.id).all()).results.map(pick),
      open: (await D.prepare(Q + "k.client_email=? AND k.invoice_id IS NULL AND k.status NOT IN ('cancelled','rejected') ORDER BY k.created_at").bind(x.client_email).all()).results.map(pick) }); }
  if (d.action === "invoiceImportRead") { const b64 = String(d.data || ""); if (b64.length > 14e6) return json({ ok: false, error: "size" }, 413);
    let bytes; try { bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); } catch { return json({ ok: false, error: "file" }, 400); }
    if (!(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) return json({ ok: false, error: "pdf" }, 400);   // %PDF
    const key = "imp:" + randHex(8); await env.EB.put(key, bytes, { metadata: { name: clip(d.name, 120), at } });
    return json({ ok: true, key, ...(await readInvoicePdf(env, bytes, d.name)) }); }
  // a task filed under the wrong project: move it (with its deliveries) to another project of the same client, or to a new one named here
  if (d.action === "taskMove") { const t = await D.prepare("SELECT id, client_email, project_id FROM tasks WHERE ref=?").bind(clip(d.task, 20)).first(); if (!t) return json({ ok: false, error: "task" }, 404);
    let pid = clip(d.project, 40);
    if (d.newName !== undefined) { const name = clip(String(d.newName || "").trim(), 140); if (!name) return json({ ok: false, error: "name" }, 400);
      const src = (await D.prepare("SELECT type, in_pkg, single FROM projects WHERE id=?").bind(t.project_id).first()) || {};
      pid = "p_" + randHex(6); await D.prepare("INSERT INTO projects (id, client_email, name, type, status, in_pkg, created_at, updated_at) VALUES (?,?,?,?,'active',?,?,?)")
        .bind(pid, t.client_email, name, src.single ? "custom" : (src.type || "custom"), src.in_pkg === 0 ? 0 : 1, at, at).run(); }
    else if (!(await D.prepare("SELECT 1 FROM projects WHERE id=? AND client_email=?").bind(pid, t.client_email).first())) return json({ ok: false, error: "project" }, 404);
    await D.batch([D.prepare("UPDATE tasks SET project_id=?, updated_at=? WHERE id=?").bind(pid, at, t.id), D.prepare("UPDATE deliverables SET project_id=? WHERE task_id=?").bind(pid, t.id)]);
    return json({ ok: true, project: pid }); }
  if (d.action === "taskUnit" || d.action === "taskExtras") {
    const t = parse(await D.prepare("SELECT * FROM tasks WHERE ref=?").bind(clip(d.task, 20)).first()); if (!t) return json({ ok: false, error: "task" }, 404);
    const p = await D.prepare("SELECT in_pkg FROM projects WHERE id=?").bind(t.project_id).first(), ag = p && p.in_pkg !== 0 ? await agreementOf(D, t.client_email) : null, terms = ag && ag.terms;
    if (!terms) return json({ ok: false, error: "terms" }, 409);
    if (d.action === "taskUnit") { const un = terms.units.find(x => x.id === d.unit) || null;
      await D.prepare("UPDATE tasks SET unit=?, type=COALESCE(?, type), updated_at=? WHERE id=?").bind(un ? un.id : null, un ? un.name : null, at, t.id).run(); return json({ ok: true }); }
    if (t.extras && t.extras.state === "accepted") return json({ ok: false, error: "accepted" }, 409);   // the client already approved these: leave them be
    const un = terms.units.find(x => x.id === t.unit) || null, sec = Math.max(0, Math.min(36000, Math.round(+d.sec || 0)));
    const items = (Array.isArray(d.items) ? d.items : []).map(id => terms.extras.find(x => x.id === id)).filter(Boolean)
      .map(x => ({ id: x.id, name: x.name, ...extraCost(x, un, sec), ...(x.kind === "dur" ? { max: x.max } : {}) })).filter(x => x.amount > 0);
    const ex = items.length ? { items, cur: terms.cur, state: "pending", at } : null;
    await D.prepare("UPDATE tasks SET extras=?, updated_at=? WHERE id=?").bind(ex ? JSON.stringify(ex) : null, at, t.id).run();
    await act(D, { ...studio, client_email: t.client_email, project_id: t.project_id, task_id: t.id, kind: "extras_set", data: { ref: t.ref, total: items.reduce((a, x) => a + x.amount, 0) } });
    if (ex) later(ctx, tellAdmin(ctx, env, { client_email: t.client_email, ref: t.ref, title: t.title }, "extras",
      { note: items.map(x => x.name + (x.detail ? " (" + x.detail + ")" : "") + " · " + fmt(x.amount, terms.cur)).join("، ") }));
    return json({ ok: true, extras: ex });
  }
  // carrying unused units into a month, by hand: the panel offers what was left last month, the studio decides
  // the client's package itself, saved from their profile
  if (d.action === "unbilled") { const email = clip(d.email, 254).toLowerCase(); return json({ ok: true, ...(await unbilledOf(D, email)) }); }
  if (d.action === "creditAdd") {   // an advance («سلفة») the client sent before the work is done
    const email = clip(d.email, 254).toLowerCase(); if (!isEmail(email)) return json({ ok: false, error: "email" }, 400);
    const a = amt(d.amount); if (!(a > 0)) return json({ ok: false, error: "amount" }, 400);
    await D.prepare("INSERT INTO credits (id, email, amount, currency, method, note, date, invoice_id, created_at) VALUES (?,?,?,?,?,?,?,NULL,?)")
      .bind("cr_" + randHex(6), email, a, clip(d.currency, 8) || "$", clip(d.method, 80), clip(d.note, 300), isDate(d.date) ? d.date : today(), at).run();
    await act(D, { ...studio, client_email: email, kind: "credit_added", data: { amount: a, cur: clip(d.currency, 8) || "$" } });
    return json({ ok: true, credit: await creditOf(D, email) });
  }
  if (d.action === "creditDel") { const r = await D.prepare("SELECT * FROM credits WHERE id=? AND invoice_id IS NULL").bind(clip(d.id, 20)).first(); if (!r) return json({ ok: false }, 404);
    if (r.amount > (await creditOf(D, r.email)) + 0.009) return json({ ok: false, error: "used" }, 409);   // already spent on an invoice
    await D.prepare("DELETE FROM credits WHERE id=?").bind(r.id).run(); return json({ ok: true }); }
  if (d.action === "clientTerms") {
    const email = clip(d.email, 254).toLowerCase(); if (!isEmail(email)) return json({ ok: false, error: "email" }, 400);
    if (!(await clientRow(D, email))) { const u = await userOf(env, email); if (!u) return json({ ok: false, error: "client" }, 404); await ensureClients(D, [{ email, name: u.name }]); }
    await D.prepare("UPDATE clients SET terms=?, updated_at=? WHERE email=?").bind(cleanTerms(d.terms), at, email).run();
    await act(D, { ...studio, client_email: email, kind: "terms_set", data: { mode: d.terms && d.terms.mode || null } });
    return json({ ok: true });
  }
  // carrying unused units into a month, by hand, for the whole client: the panel offers what was left last month, the studio decides
  if (d.action === "carryInfo" || d.action === "carrySave") {
    const email = d.email ? clip(d.email, 254).toLowerCase() : ((await D.prepare("SELECT client_email FROM projects WHERE id=?").bind(clip(d.project, 40)).first()) || {}).client_email;
    const a = email && await agreementOf(D, email); if (!a || a.terms.mode !== "package") return json({ ok: false, error: "terms" }, 404);
    const month = /^\d{4}-\d{2}$/.test(d.month || "") ? d.month : monthOf(now()), pm = monthBefore(month);
    if (d.action === "carrySave") {
      const units = {}; for (const u of a.terms.units) { const n = Math.max(0, Math.min(999, Math.round(+((d.units || {})[u.id]) || 0))); if (n) units[u.id] = n; }
      const c = { ...(a.carry || {}), [month]: units }; Object.keys(c).sort().slice(0, -6).forEach(k => delete c[k]);   // the last six months are enough
      await D.prepare("UPDATE clients SET carry=?, updated_at=? WHERE email=?").bind(JSON.stringify(c), at, email).run();
      await act(D, { ...studio, client_email: email, kind: "carry_set", data: { month, units } });
      return json({ ok: true });
    }
    const used = (await usageOf(D, email, pm)).used, pc = carryOf(a, pm);
    return json({ ok: true, email, month, prev: pm, current: carryOf(a, month),
      units: a.terms.units.map(u => ({ id: u.id, name: u.name, left: Math.max(0, u.inc + (+pc[u.id] || 0) - (used[u.id] || 0)) })) });
  }
  // a clean start for billing (test invoices): every client invoice, and the invoices on requests (the requests stay); the numbering starts again.
  // preview first; with confirm a JSON copy goes to R2 before anything is removed
  if (d.action === "invoicesPurge") {
    const rows = (await D.prepare("SELECT * FROM invoices").all()).results, orders = [];
    await kvEach(env, "order:", async (k, o) => { if (o.invoice || (o.deposit && o.deposit.invoice)) orders.push([k, o]); });
    if (!d.confirm) return json({ ok: true, invoices: rows.length, orders: orders.length });
    if (env.R2) await env.R2.put("backups/purge/" + Date.now() + "-invoices.json", JSON.stringify({ at, invoices: rows, orders: orders.map(([k, o]) => ({ key: k, invoice: o.invoice || null, deposit: o.deposit || null })) })).catch(() => {});
    await D.prepare("DELETE FROM invoices").run();
    await D.batch([D.prepare("UPDATE tasks SET invoice_id=NULL WHERE invoice_id IS NOT NULL"), D.prepare("DELETE FROM pkg_billed"), D.prepare("DELETE FROM pkg_pay"), D.prepare("DELETE FROM credits WHERE invoice_id IS NOT NULL")]);
    for (const [k, o] of orders) { delete o.invoice; if (o.deposit) delete o.deposit.invoice; await env.EB.put(k, JSON.stringify(o)); }
    await D.prepare("CREATE TABLE IF NOT EXISTS seq (name TEXT PRIMARY KEY, n INTEGER NOT NULL)").run();
    await D.prepare("DELETE FROM seq WHERE name='inv'").run(); await env.EB.put("invseq", "0");
    return json({ ok: true, invoices: rows.length, orders: orders.length });
  }
  if (d.action === "monthBill") {
    const email = d.email ? clip(d.email, 254).toLowerCase() : ((await D.prepare("SELECT client_email FROM projects WHERE id=?").bind(clip(d.project, 40)).first()) || {}).client_email;
    const a = email && await agreementOf(D, email); if (!a) return json({ ok: false, error: "terms" }, 404);
    const month = /^\d{4}-\d{2}$/.test(d.month || "") ? d.month : monthOf(now()), c = await clientRow(D, email), u = await userOf(env, email);
    return json({ ok: true, email, project: "", cur: a.terms.cur, month, items: await monthLines(D, email, month),
      title: ((c && (c.company || c.name)) || (u && u.name) || email) + " · " + new Date(month + "-15T12:00:00Z").toLocaleDateString("ar-u-nu-latn", { month: "long", year: "numeric" }) });
  }
  if (d.action === "studioTask") {
    const p = d.project === SINGLE ? (isEmail(clip(d.client_email, 254).toLowerCase()) ? await singlesOf(D, clip(d.client_email, 254)) : null)
      : await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.project, 40)).first(); if (!p) return json({ ok: false, error: "project" }, 404);
    const title = clip(d.title, 140); if (!title) return json({ ok: false, error: "title" }, 400);
    const cd = clip(d.confirmed_date, 10); if (cd && !isDate(cd)) return json({ ok: false, error: "date" }, 400);
    // work already finished (before the client joined the workspace, or done off the platform): recorded as completed on its day,
    // so the reports count it in its period; the client is not notified about it
    const dd = d.done ? clip(d.done_date, 10) : ""; if (d.done && (!isDate(dd) || dd > today())) return json({ ok: false, error: "date" }, 400);
    const pr = PRIORITIES.includes(d.priority) ? d.priority : "normal", st = d.done ? "completed" : cd ? "accepted" : "review", born = d.done ? dd + "T12:00:00.000Z" : at;
    // several at once (4 posters, 3 episodes…): each its own task, named one by one or numbered after the title; with the unit of the client's package
    const n = Math.max(1, Math.min(30, Math.round(+d.count || 1))), names = Array.isArray(d.names) ? d.names.map(x => clip(x, 140)) : [];
    const ag = p.in_pkg !== 0 && d.unit ? await agreementOf(D, p.client_email) : null, un = ag && ag.terms.units.find(u => u.id === d.unit) || null;
    const refs = [];
    for (let i = 0; i < n; i++) {
      const id = "t_" + randHex(8), ref = await newRef(D), tt = names[i] || (n > 1 ? title + " " + (i + 1) : title);
      await D.prepare(`INSERT INTO tasks (id, ref, project_id, client_email, title, type, description, priority, confirmed_date, status, assignee, created_by, created_at, updated_at, completed_at, unit) VALUES (?,?,?,?,?,?,?,?,?,?,?,'studio',?,?,?,?)`)
        .bind(id, ref, p.id, p.client_email, tt, un ? un.name : clip(d.type, 60), clip(d.description, 4000), pr, cd || null, st, clip(d.assignee, 80) || null, born, born, d.done ? born : null, un ? un.id : null).run();
      await act(D, { ...studio, client_email: p.client_email, project_id: p.id, task_id: id, kind: "task_created", data: { ref, title: tt, by_studio: true, confirmed_date: cd || null, priority: pr, done_before: d.done ? dd : undefined } });
      refs.push(ref);
    }
    await D.prepare("UPDATE projects SET updated_at=? WHERE id=?").bind(at, p.id).run();
    // one message to the client, even for several tasks
    const all = Array.from({ length: n }, (_, i) => names[i] || (n > 1 ? title + " " + (i + 1) : title));
    if (!d.done) later(ctx, tellAdmin(ctx, env, { client_email: p.client_email, ref: refs[0], title: n > 1 ? all.slice(0, 4).join("، ") + (n > 4 ? "…" : "") : title, confirmed_date: cd || null, status: st }, "added", { count: n }));
    return json({ ok: true, ref: refs[0], refs });
  }
  if (d.action === "point" || d.action === "pointAdd") {
    const dl = parseD(await D.prepare("SELECT * FROM deliverables WHERE id=?").bind(clip(d.deliverable, 40)).first() || {}); if (!dl.id) return json({ ok: false }, 404);
    const aw = { ...studio, client_email: dl.client_email, project_id: dl.project_id, task_id: dl.task_id };
    if (d.action === "pointAdd") {
      const p = cleanPoints([{ t: d.t, text: d.text, kind: d.kind }])[0]; if (!p) return json({ ok: false, error: "text" }, 400);
      p.by = "studio"; p.at = at; if (d.internal) p.internal = true; dl.points.push(p);
      await D.prepare("UPDATE deliverables SET points=? WHERE id=?").bind(JSON.stringify(dl.points), dl.id).run();
      await act(D, { ...aw, kind: "point_added", data: { label: dl.label, t: p.t || undefined, internal: !!p.internal, kind: p.kind } });
      return json({ ok: true, points: dl.points });
    }
    const i = +d.index, p = dl.points[i]; if (!p) return json({ ok: false }, 404);
    const st = PT_ST.includes(d.status) ? d.status : d.done !== undefined ? (d.done ? "resolved" : "open") : null; if (!st) return json({ ok: false }, 400);
    const from = p.status || (p.done ? "resolved" : "open"); p.status = st; p.done = st === "resolved" || st === "na"; p.statusAt = at;
    await D.prepare("UPDATE deliverables SET points=? WHERE id=?").bind(JSON.stringify(dl.points), dl.id).run();
    if (from !== st) await act(D, { ...aw, kind: "point_status", data: { label: dl.label, t: p.t || undefined, text: p.text.slice(0, 80), from, to: st, internal: !!p.internal } });
    return json({ ok: true });
  }
  if (d.action === "removeComment" || d.action === "removeFile") {
    const tb = d.action === "removeComment" ? "comments" : "files", r = await D.prepare(`SELECT * FROM ${tb} WHERE id=? AND deleted_at IS NULL`).bind(clip(d.id, 40)).first();
    if (!r) return json({ ok: false }, 404);
    await D.prepare(`UPDATE ${tb} SET deleted_at=? WHERE id=?`).bind(at, r.id).run(); return json({ ok: true });
  }
  if (d.action === "studioFile" || (d.action === "studioComment" && d.scope === "project")) {
    const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.project, 40)).first(); if (!p) return json({ ok: false, error: "project" }, 404);
    if (d.action === "studioFile") return addFile(ctx, D, { project: p, by: "studio", by_name: "Eyeblink Studio", d });
    return addComment(ctx, D, { scope: "project", project: p, author: "studio", author_name: "Eyeblink Studio", body: d.body, links: d.links });
  }
  const t = parse(await D.prepare("SELECT t.*, p.name AS project_name FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.ref=?").bind(clip(d.task, 12)).first());
  if (!t) return json({ ok: false, error: "task" }, 404);
  const tw = { ...studio, client_email: t.client_email, project_id: t.project_id, task_id: t.id }, note = clip(d.note, 3000);
  if (d.action === "taskEdit") {
    const f = {}; if (d.title !== undefined) { f.title = clip(d.title, 140); if (!f.title) return json({ ok: false, error: "title" }, 400); }
    if (d.description !== undefined) f.description = clip(d.description, 4000); if (d.type !== undefined) f.type = clip(d.type, 60);
    if (d.priority !== undefined) { if (!PRIORITIES.includes(d.priority)) return json({ ok: false }, 400); f.priority = d.priority; }
    if (d.assignee !== undefined) f.assignee = clip(d.assignee, 80) || null;
    const k = Object.keys(f); if (!k.length) return json({ ok: true });
    await D.prepare(`UPDATE tasks SET ${k.map(x => x + "=?").join(", ")}, updated_at=? WHERE id=?`).bind(...k.map(x => f[x]), at, t.id).run();
    await act(D, { ...tw, kind: "task_edited", data: { ref: t.ref, title: f.title || t.title, fields: k } });
    return json({ ok: true });
  }
  if (d.action === "taskDelete") {
    await D.batch([D.prepare("DELETE FROM deliverables WHERE task_id=?").bind(t.id), D.prepare("DELETE FROM comments WHERE task_id=?").bind(t.id), D.prepare("UPDATE files SET task_id=NULL WHERE task_id=?").bind(t.id), D.prepare("DELETE FROM tasks WHERE id=?").bind(t.id)]);
    await act(D, { ...studio, client_email: t.client_email, project_id: t.project_id, kind: "task_deleted", data: { ref: t.ref, title: t.title } });
    await unlinkTeam(env, new Set([t.ref]));
    return json({ ok: true });
  }
  if (d.action === "studioComment") return addComment(ctx, D, { scope: "task", task: t, author: "studio", author_name: "Eyeblink Studio", body: d.body, links: d.links });
  if (d.action === "deliver") {
    if (!["accepted","progress","revision","feedback","final"].includes(t.status)) return json({ ok: false, error: "state" }, 409);
    const url = clip(d.url, 600); if (!isUrl(url)) return json({ ok: false, error: "url" }, 400);
    const v = ((await D.prepare("SELECT MAX(version) AS v FROM deliverables WHERE task_id=?").bind(t.id).first()).v || 0) + 1, fin = !!d.final, label = fin ? "Final" : "V" + v, to = fin ? "final" : "feedback";
    const id = "d_" + randHex(6);
    await D.prepare("UPDATE deliverables SET status='superseded' WHERE task_id=? AND status='sent'").bind(t.id).run();
    await D.prepare("INSERT INTO deliverables (id, task_id, project_id, client_email, version, label, is_final, title, url, links, note, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,'sent',?)")
      .bind(id, t.id, t.project_id, t.client_email, v, label, fin ? 1 : 0, clip(d.title, 140), url, JSON.stringify(cleanLinks(d.links)), note, at).run();
    await D.prepare("UPDATE tasks SET status=?, updated_at=? WHERE id=?").bind(to, at, t.id).run();
    await act(D, { ...tw, kind: "delivered", data: { label, version: v, final: fin, note: note || undefined } });
    if (t.status !== to) await act(D, { ...tw, kind: "status", data: { from: t.status, to } });
    t.status = to; later(ctx, tellAdmin(ctx, env, t, "deliver", { label, final: fin, note }));
    return json({ ok: true, id, label });
  }
  const setStatus = async (to, extra) => {
    await D.prepare("UPDATE tasks SET status=?, studio_note=?, updated_at=?" + (to === "completed" ? ", completed_at=?" : "") + " WHERE id=?").bind(...[to, note || "", at].concat(to === "completed" ? [at] : []), t.id).run();
    await act(D, { ...tw, kind: "status", data: { from: t.status, to, note: note || undefined, ...(extra || {}) } });
    t.status = to;
  };
  if (d.action === "review") {
    if (d.decision === "review") { await setStatus("review"); return json({ ok: true }); }
    if (d.decision === "accept") {
      const cd = clip(d.confirmed_date, 10); if (!isDate(cd)) return json({ ok: false, error: "date" }, 400);
      await D.prepare("UPDATE tasks SET confirmed_date=? WHERE id=?").bind(cd, t.id).run(); t.confirmed_date = cd;
      await setStatus("accepted", { confirmed_date: cd });
      later(ctx, tellAdmin(ctx, env, t, "accept", { note })); return json({ ok: true });
    }
    if (d.decision === "info") { if (!note) return json({ ok: false, error: "note" }, 400); await setStatus("info"); later(ctx, tellAdmin(ctx, env, t, "info", { note })); return json({ ok: true }); }
    if (d.decision === "reject") { await setStatus("rejected"); later(ctx, tellAdmin(ctx, env, t, "reject", { note })); return json({ ok: true }); }
    return json({ ok: false }, 400);
  }
  if (d.action === "status") {
    if (!STATUSES.includes(d.status)) return json({ ok: false }, 400);
    if (d.status === "accepted" && !t.confirmed_date) return json({ ok: false, error: "date first" }, 400);
    if (d.status === t.status) return json({ ok: true });
    await setStatus(d.status);
    later(ctx, tellAdmin(ctx, env, t, d.status === "progress" ? "progress" : d.status === "completed" ? "completed" : "status", { note }));
    return json({ ok: true });
  }
  if (d.action === "date") {
    const cd = clip(d.confirmed_date, 10); if (!isDate(cd)) return json({ ok: false, error: "date" }, 400);
    if (cd === t.confirmed_date) return json({ ok: true });
    await D.prepare("UPDATE tasks SET confirmed_date=?, updated_at=? WHERE id=?").bind(cd, at, t.id).run();
    await act(D, { ...tw, kind: "date_changed", data: { from: t.confirmed_date, to: cd, note: note || undefined } });
    const had = !!t.confirmed_date; t.confirmed_date = cd;
    if (had) later(ctx, tellAdmin(ctx, env, t, "date", { note }));
    return json({ ok: true });
  }
  if (d.action === "dateDecision") {
    const cr = t.change_request; if (!cr || cr.status !== "pending") return json({ ok: false, error: "no request" }, 404);
    cr.status = d.approve ? "approved" : "declined"; cr.decidedAt = at;
    const to = d.approve ? (isDate(d.date) ? d.date : cr.date) : t.confirmed_date;
    await D.prepare("UPDATE tasks SET change_request=?, confirmed_date=?, updated_at=? WHERE id=?").bind(JSON.stringify(cr), to, at, t.id).run();
    await act(D, { ...tw, kind: "date_change_decided", data: { approved: !!d.approve, from: t.confirmed_date, to } });
    t.confirmed_date = to; later(ctx, tellAdmin(ctx, env, t, d.approve ? "date" : "dateNo", { note }));
    return json({ ok: true });
  }
  return json({ ok: false }, 400);
}
