// What the studio reads in the workspace (the panel): the board of tasks and projects, or the one view a request names.
import { isAdmin, json, SITE, siteSettings, brandKit, brandZip } from "../../shared.js";
import { db } from "../../db.js";
import { STATUSES, OPEN, now, today, clip, parse, parseP, parseA, userOf, brandOf, monthOf, isMonth, quotaUse, htmlRes } from "../core.js";
import { agreementOf, cycleOf, usageOf, creditOf } from "../agreement.js";
import { parseI, invoiceWork, workBadges, billPage, invoiceOf } from "../billing.js";
import { monthReport, reportPage, periodPage } from "../reports.js";
import { prefsOf, waConfig, waReady, tgTok, tgConf } from "../notify.js";
import { deliverablesOf, commentsOf, spaceOf } from "../space.js";
import { runRules, dropStale } from "../jobs.js";
import { clientsList, agreementsAll, clientRow, ensureClients, clientsOverview } from "../clients.js";
import { dprojectsOf } from "./digital.js";
export async function studioGet(request, env, q){
  if (!(await isAdmin(request, env))) return json({ ok: false }, 401);
  const D = await db(env); if (!D) return json({ ok: false, error: "db" }, 503);
  if (q.get("view") === "billing") {
    const invoices = await workBadges(D, (await D.prepare("SELECT i.*, p.name AS project_name FROM invoices i LEFT JOIN projects p ON p.id=i.project_id ORDER BY COALESCE((SELECT MAX(json_extract(value,'$.date')) FROM json_each(i.payments)), i.issue_date) DESC, i.created_at DESC LIMIT 1000").all()).results.map(x => parseI(x)));
    const projects = (await D.prepare("SELECT id, name, client_email, status, in_pkg, single FROM projects ORDER BY updated_at DESC").all()).results;
    const clients = await clientsList(env), dprojects = await dprojectsOf(D, Object.fromEntries(clients.map(c => [c.email, c.lang])));
    const advances = (await D.prepare("SELECT date, amount, currency FROM credits WHERE invoice_id IS NULL AND amount>0").all()).results;   // paid ahead: Today counts them in the month they came
    return json({ ok: true, invoices, projects, dprojects, advances, agreements: await agreementsAll(D), clients, today: today() });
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
      projects, tasks, invoices, dprojects: await dprojectsOf(D, { [em]: u.lang }, em), activity, sends, prefs: { email_cats: P.email_cats, wa_cats: P.wa_cats, consent: P.consent, wa_phone: P.wa_phone ? "+" + P.wa_phone.replace(/\d(?=\d{4})/g, "•") : "", wa_consent_at: P.wa_consent_at, wa_withdrawn_at: P.wa_withdrawn_at } });
  }
  if (q.get("view") === "notify") {
    const inbox = (await D.prepare("SELECT * FROM notifications WHERE recipient='studio' ORDER BY id DESC LIMIT 60").all()).results.map(parseA);
    const where = [], args = [];
    if (["email","whatsapp","push","telegram"].includes(q.get("channel"))) { where.push("channel=?"); args.push(q.get("channel")); }
    if (["sent","failed","retry","skipped"].includes(q.get("status"))) { where.push("status=?"); args.push(q.get("status")); }
    const log = (await D.prepare(`SELECT id, at, channel, recipient, target, kind, status, attempts, error, next_try_at, delivery, (channel='email' AND payload IS NOT NULL) AS view FROM notify_log ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY id DESC LIMIT 200`).bind(...args).all()).results;
    const stats = (await D.prepare("SELECT channel, status, COUNT(*) AS n FROM notify_log WHERE at>=? GROUP BY channel, status").bind(new Date(Date.now() - 30 * 864e5).toISOString()).all()).results;
    const cfg = await waConfig(env);
    await dropStale(D);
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
  // the board: every task (or the ones the filters name) and every project
  const where = [], args = [];
  if (STATUSES.includes(q.get("status"))) { where.push("t.status=?"); args.push(q.get("status")); }
  if (q.get("client")) { where.push("t.client_email=?"); args.push(q.get("client").toLowerCase()); }
  if (q.get("project")) { where.push("t.project_id=?"); args.push(q.get("project")); }
  const tasks = (await D.prepare(`SELECT t.*, p.name AS project_name FROM tasks t JOIN projects p ON p.id=t.project_id ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY COALESCE(t.confirmed_date, t.requested_date, substr(t.created_at,1,10)) DESC, t.created_at DESC LIMIT 500`).bind(...args).all()).results.map(parse);
  const projects = (await D.prepare(`SELECT p.*, (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND t.status IN (${OPEN.map(s => `'${s}'`).join(",")})) AS open_tasks,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id) AS all_tasks,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND substr(t.created_at,1,7)=? AND t.status NOT IN ('cancelled','rejected')) AS month_tasks FROM projects p ORDER BY p.updated_at DESC`).bind(monthOf(now())).all()).results.map(parseP);
  let activity = [], deliverables = [], comments = [];
  if (q.get("task")) { const t = await D.prepare("SELECT id FROM tasks WHERE ref=?").bind(q.get("task")).first();
    if (t) { activity = (await D.prepare("SELECT * FROM activity WHERE task_id=? ORDER BY id DESC LIMIT 80").bind(t.id).all()).results.map(parseA); deliverables = await deliverablesOf(D, t.id); comments = await commentsOf(D, "task", t.id); } }
  const clients = await clientsList(env);
  const inboxUnread = (await D.prepare("SELECT COUNT(*) AS n FROM notifications WHERE recipient='studio' AND read_at IS NULL").first()).n;
  await dropStale(D);
  const pending = (await D.prepare("SELECT id, rule, recipient, kind, title, sub, created_at FROM pending_sends WHERE done_at IS NULL ORDER BY id LIMIT 50").all()).results;   // "ask me first" messages, for Today
  return json({ ok: true, tasks, projects, clients, agreements: await agreementsAll(D), activity, deliverables, comments, inboxUnread, pending, today: today() });
}
