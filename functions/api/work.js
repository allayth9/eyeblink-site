import { cleanMoment, momentText, isAdmin, json, randHex, currentUser, SITE, siteSettings, later, brandKit, brandZip } from "../_lib/shared.js";
import { db } from "../_lib/db.js";
import { OPEN, PRIORITIES, cadenceOf, now, today, isDate, clip, cleanLinks, parse, parseP, parseA, parseD, cleanPoints, forClient, newRef, act, MINE, myProject, myTask, adminLink, brandOf, brandBrief, cleanBrief, monthOf, isMonth, quotaUse, htmlRes } from "../_lib/work/core.js";
import { unitOf, agreementOf, SINGLE, singlesOf, forClientP, clientAgreement, creditOf } from "../_lib/work/agreement.js";
import { parseI, invoiceWork, workBadges, billPage, invoiceOf } from "../_lib/work/billing.js";
import { monthReport, reportPage, periodPage } from "../_lib/work/reports.js";
import { forwardToTeam, CATS, ESSENTIAL, CONSENT_V, normPhone, prefsOf, waConfig, waReady, vapid, okEndpoint, pushSend, tgTok, tgConf, tgSend, cleanNotify, toStudio, tgHook } from "../_lib/work/notify.js";
import { deliverablesOf, commentsOf, spaceOf, addComment, addFile } from "../_lib/work/space.js";
import { sweepNotify } from "../_lib/work/jobs.js";
import { adminGet, adminPost } from "../_lib/work/admin.js";
// Workspace for Active Clients — projects, task requests, requested vs confirmed dates, activity log.
// Accounts stay where they are (KV "EB"); the workspace lives in Cloudflare D1 (binding "DB"). Tables are created on first use.
//
// Active Client (signed in, role "client"; only their own projects and tasks):
//   GET  /api/work?view=dash            summary, projects, recent tasks, upcoming dates, activity
//   GET  /api/work?project=ID           one project with its tasks and activity
//   GET  /api/work?task=REF             one task with its activity
//   POST /api/work { action:"task", project, title, type, description, details, notes, priority, requested_date, links }
//                  { action:"reply", task, text, links }            answer the studio's request for information
//                  { action:"dateChange", task, date, reason }       ask to move the confirmed date (the studio decides)
//                  { action:"tasks", project, items:[{ title, … same fields as "task" }] }   up to 10 tasks in one go
//                  { action:"cancel", task }                         only before the studio accepts it
//                  { action:"decide", task, deliverable, decision:"approve"|"changes", note, points:[{t:"00:12", text}] }   on the latest version
//                  { action:"comment", scope:"task"|"project", task|project, body, links }   { action:"deleteComment", id }   (own only)
//                  { action:"file", project, category, title, url, note }   { action:"deleteFile", id }   (own only)
// Studio (admin password as Bearer):
//   GET  /api/work?admin=1[&status=&client=&project=]
//   POST /api/work { action:"project", id?, client_email, name, description, type, services, start_date, end_date, status, quota }
//                  { action:"review", task, decision:"review"|"accept"|"info"|"reject", confirmed_date, note }
//                  { action:"status", task, status, note }  { action:"date", task, confirmed_date, note }
//                  { action:"dateDecision", task, approve, date }
//                  { action:"deliver", task, url, title, note, final, links }   V1, V2… or Final (a Google Drive link, etc.)
//                  { action:"point", deliverable, index, done }   tick off a revision point
//                  { action:"studioComment", scope, task|project, body, links }  { action:"removeComment", id }
//                  { action:"studioFile", project, category, title, url, note }  { action:"removeFile", id }
//   GET  /api/work?admin=1&space=PROJECT_ID   that project's discussion, files and deliveries
//   GET  /api/work?admin=1&view=notify       studio inbox, delivery log (e-mail / WhatsApp), WhatsApp setup status
//   POST /api/work { action:"studioRead", ids|all }  { action:"retryNotif", id }  { action:"waConfig", … }  { action:"waTest", phone, lang }
// Billing (Phase 6): invoices for clients, kept by hand (no payment gateway): six statuses — pending, partial, paid, overdue
// (pending/partial past the due date), cancelled, refunded. Same numbering as the order invoices (D1 "seq", see newInvoice).
//   client: GET ?view=invoices | ?invoiceDoc=ID (printable page)
//   studio: GET ?admin=1&view=billing | ?admin=1&invoiceDoc=ID | ?admin=1&view=reports&from=&to= | ?admin=1&profile=EMAIL
//           POST { action:"invoice", id?, client_email, project_id, title, period, items:[{desc,qty,unit}], currency, discount, issue_date, due_date, note, send }
//                { action:"invoicePay", id, amount, method, date, note }  { action:"invoiceUnpay", id, index }
//                { action:"invoiceStatus", id, status:"cancelled"|"refunded"|"reopen", amount, note }  { action:"invoiceSend", id }  { action:"invoiceDelete", id }
// Extensions (Phase 7): monthly quota per project (tasks beyond it are flagged, not blocked), a creative brief on each task,
// recurring tasks made by the studio (weekly / monthly), a monthly report per project (page + PDF, sent by hand or on the 1st),
// the project's Google Drive folder, and timecodes in comments.
//   client: GET ?report=PROJECT&month=YYYY-MM | ?reportDoc=PROJECT&month=YYYY-MM
//   studio: GET ?admin=1&report=… | ?admin=1&reportDoc=…   POST { action:"recurring", id?, project_id, title, type, description, every:"week"|"month", dow, dom, due_days, start, active }
//           { action:"recurringDelete", id }  { action:"recurringRun", id }  { action:"sendReport", project, month }
// Notifications (Phase 5): every studio decision becomes one event → in-app (always) + e-mail + WhatsApp, each by the client's own
// preferences. WhatsApp goes only to a number the client confirmed with explicit consent, through Meta's official Cloud API, and a
// failed send never blocks the work: it is logged and retried (5 min, 30 min, 2 h).
//   client: GET ?view=notifications | ?view=unread | ?view=prefs   POST { action:"read", ids|all }  { action:"prefs", email_cats, wa_cats, wa_phone, wa_consent }
// what a client receives about a task: everything but the studio's internal fields
function cparse(t){ t = parse(t); if (t) delete t.assignee; return t; }
export async function onRequestGet(ctx) {
  const { request, env } = ctx, q = new URL(request.url).searchParams;
  later(ctx, sweepNotify(env));
  if (q.get("admin")) return adminGet(request, env, q);
  const u = await currentUser(request, env); if (!u) return json({ ok: false, error: "login" }, 401);
  if (u.role !== "client") return json({ ok: false, error: "not client" }, 403);
  if (u.mustChange) return json({ ok: false, error: "password" }, 403);   // a temporary password: choose your own first
  const D = await db(env); if (!D) return json({ ok: false, error: "db" }, 503);
  const e = u.email, open = OPEN.map(s => `'${s}'`).join(",");
  const unreadN = async () => (await D.prepare("SELECT COUNT(*) AS n FROM notifications WHERE recipient=? AND read_at IS NULL").bind(e).first()).n;
  if (q.get("view") === "unread") return json({ ok: true, unread: await unreadN() });
  if (q.get("view") === "tasks") return json({ ok: true, tasks: (await D.prepare(`SELECT t.*, p.name AS project_name, p.type AS project_type FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.project_id IN ${MINE} ORDER BY COALESCE(t.confirmed_date, t.requested_date, substr(t.created_at,1,10)) DESC, t.created_at DESC LIMIT 500`).bind(e).all()).results.map(cparse),
    projects: (await D.prepare(`SELECT id, name, type, status FROM projects WHERE id IN ${MINE} ORDER BY name`).bind(e).all()).results,
    recurring: (await D.prepare(`SELECT r.id, r.title, r.every, r.dow, r.dom, r.due_days, r.next_run, r.project_id, p.name AS project_name FROM recurring r JOIN projects p ON p.id=r.project_id WHERE r.project_id IN ${MINE} AND r.active=1`).bind(e).all()).results });
  if (q.get("view") === "brand") return json({ ok: true, brand: await brandOf(D, e) });
  if (q.get("view") === "brandZip") return brandZip(env, await brandKit(D, e), u.name || e.split("@")[0]);
  if (q.get("view") === "notifications") return json({ ok: true, unread: await unreadN(), items: (await D.prepare("SELECT * FROM notifications WHERE recipient=? ORDER BY id DESC LIMIT 40").bind(e).all()).results.map(parseA) });
  if (q.get("report") || q.get("reportDoc")) {
    const p = await myProject(D, e, clip(q.get("report") || q.get("reportDoc"), 40)); if (!p) return q.get("reportDoc") ? htmlRes("not found", 404) : json({ ok: false }, 404);
    const month = isMonth(q.get("month")) ? q.get("month") : monthOf(now()), R = await monthReport(D, p, month);
    return q.get("reportDoc") ? htmlRes(reportPage(R, u, u.lang === "en" ? "en" : "ar")) : json({ ok: true, report: R });
  }
  if (q.get("view") === "reports") return json({ ok: true, reports: (await D.prepare("SELECT id, from_d, to_d, data, sent_at FROM client_reports WHERE email=? AND sent_at IS NOT NULL ORDER BY to_d DESC LIMIT 60").bind(e).all()).results
    .map(r => { let R = {}; try { R = JSON.parse(r.data); } catch {} return { id: r.id, from: r.from_d, to: r.to_d, nums: R.nums || {}, projects: (R.projects || []).map(p => p.name) }; }) });
  if (q.get("creportDoc")) { const r = await D.prepare("SELECT * FROM client_reports WHERE id=? AND email=? AND sent_at IS NOT NULL").bind(clip(q.get("creportDoc"), 20), e).first(); if (!r) return htmlRes("not found", 404);
    return htmlRes(periodPage(JSON.parse(r.data), u, u.lang === "en" ? "en" : "ar", r.note)); }
  if (q.get("view") === "invoices") return json({ ok: true, invoices: await workBadges(D, (await D.prepare("SELECT i.*, p.name AS project_name FROM invoices i LEFT JOIN projects p ON p.id=i.project_id WHERE i.client_email=? AND i.sent_at IS NOT NULL ORDER BY COALESCE((SELECT MAX(json_extract(value,'$.date')) FROM json_each(i.payments)), i.issue_date) DESC, i.created_at DESC LIMIT 200").bind(e).all()).results.map(x => parseI(x))), credit: await creditOf(D, e), creditCur: ((await D.prepare("SELECT currency FROM credits WHERE email=? ORDER BY created_at DESC LIMIT 1").bind(e).first()) || {}).currency || "$" });
  if (q.get("invoicePdf")) { const x = await invoiceOf(D, q.get("invoicePdf")); const k = x && x.client_email === e && x.sent_at && x.source && x.source.pdf;
    const v = k && /^imp:[a-f0-9]{16}$/.test(k) ? await env.EB.get(k, "arrayBuffer") : null; if (!v) return htmlRes("not found", 404);
    return new Response(v, { headers: { "content-type": "application/pdf", "content-disposition": "inline", "cache-control": "private, no-store" } }); }
  if (q.get("invoiceDoc")) { const x = await invoiceOf(D, q.get("invoiceDoc")); if (!x || x.client_email !== e || !x.sent_at) return htmlRes("not found", 404);
    return htmlRes(billPage(x, u, u.lang === "en" ? "en" : "ar", { project: x.project_name, email: (await siteSettings(env)).email, work: await invoiceWork(D, x, u.lang === "en") })); }
  if (q.get("view") === "prefs") { const cfg = await waConfig(env), tg = await tgConf(env), link = await D.prepare("SELECT username, linked_at FROM tg_links WHERE email=?").bind(e).first();
    const subs = (await D.prepare("SELECT endpoint FROM push_subs WHERE email=?").bind(e).all()).results;
    return json({ ok: true, prefs: await prefsOf(D, e), cats: CATS, wa: { available: waReady(env, cfg) },
      push: { key: (await vapid(D)).pub, devices: subs.length, endpoints: subs.map(x => x.endpoint.slice(-24)) },
      tg: { available: !!(tg && tg.bot && tgTok(env)), bot: tg && tg.bot, linked: !!link, username: link && link.username, since: link && link.linked_at } }); }
  if (q.get("project")) {
    const p = parseP(await myProject(D, e, q.get("project"))); if (!p) return json({ ok: false }, 404);
    const tasks = (await D.prepare("SELECT * FROM tasks WHERE project_id=? ORDER BY COALESCE(confirmed_date, requested_date, substr(created_at,1,10)) DESC, created_at DESC").bind(p.id).all()).results.map(cparse);
    const activity = (await D.prepare("SELECT * FROM activity WHERE project_id=? ORDER BY id DESC LIMIT 40").bind(p.id).all()).results.map(parseA);
    const recurring = (await D.prepare("SELECT id, title, every, dow, dom, due_days, next_run, active FROM recurring WHERE project_id=? AND active=1 ORDER BY next_run").bind(p.id).all()).results;
    return json({ ok: true, me: e, project: await forClientP(D, p, u.lang === "en"), agreement: await clientAgreement(D, e), tasks, activity, quota_used: await quotaUse(D, p.id), recurring, ...(await spaceOf(D, p.id)) });
  }
  if (q.get("task")) {
    const t = cparse(await myTask(D, e, q.get("task"))); if (!t) return json({ ok: false }, 404);
    const activity = (await D.prepare("SELECT * FROM activity WHERE task_id=? ORDER BY id DESC LIMIT 80").bind(t.id).all()).results.map(parseA).filter(a => !(a.data && a.data.internal));
    const files = (await D.prepare("SELECT id, category, title, url, created_at FROM files WHERE task_id=? ORDER BY created_at").bind(t.id).all()).results;   // the client's own attachments to this task
    return json({ ok: true, me: e, task: t, activity, files, deliverables: forClient(await deliverablesOf(D, t.id)), comments: await commentsOf(D, "task", t.id) });
  }
  const projects = (await D.prepare(`SELECT p.*, (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND t.status IN (${open})) AS open_tasks,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND t.status='completed') AS done_tasks,
      (SELECT MIN(t.confirmed_date) FROM tasks t WHERE t.project_id=p.id AND t.status IN (${open}) AND t.confirmed_date >= ?3) AS next_date,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id=p.id AND substr(t.created_at,1,7)=?2 AND t.status NOT IN ('cancelled','rejected')) AS month_tasks FROM projects p WHERE p.id IN ${MINE} ORDER BY p.status='active' DESC, p.updated_at DESC`).bind(e, monthOf(now()), today()).all()).results.map(parseP);
  for (const p of projects) await forClientP(D, p, u.lang === "en");
  const counts = {}; for (const r of (await D.prepare(`SELECT status, COUNT(*) AS n FROM tasks WHERE project_id IN ${MINE} GROUP BY status`).bind(e).all()).results) counts[r.status] = r.n;
  const tasks = (await D.prepare(`SELECT t.*, p.name AS project_name FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.project_id IN ${MINE} ORDER BY t.updated_at DESC LIMIT 12`).bind(e).all()).results.map(cparse);
  const upcoming = (await D.prepare(`SELECT t.ref, t.title, t.confirmed_date, t.status, p.name AS project_name FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.project_id IN ${MINE}
      AND t.confirmed_date >= ?2 AND t.status IN (${open}) ORDER BY t.confirmed_date LIMIT 6`).bind(e, today()).all()).results;
  // the home screen: what waits on the client, each project's pulse, the latest versions and what is coming
  const due = (await D.prepare("SELECT id, no, title, currency, total, paid, status, due_date FROM invoices WHERE client_email=?1 AND sent_at IS NOT NULL AND status IN ('pending','partial') ORDER BY due_date IS NULL, due_date LIMIT 8").bind(e).all()).results;
  const delivered = (await D.prepare(`SELECT d.id, d.label, d.is_final, d.status, d.created_at, t.ref, t.title, t.status AS task_status, p.name AS project_name FROM deliverables d JOIN tasks t ON t.id=d.task_id JOIN projects p ON p.id=d.project_id
      WHERE d.project_id IN ${MINE} ORDER BY d.created_at DESC LIMIT 5`).bind(e).all()).results;
  const recurring = (await D.prepare(`SELECT r.title, r.next_run, p.name AS project_name FROM recurring r JOIN projects p ON p.id=r.project_id WHERE r.project_id IN ${MINE} AND r.active=1 ORDER BY r.next_run LIMIT 4`).bind(e).all()).results;
  const moves = (await D.prepare(`SELECT t.ref, t.title, t.confirmed_date, t.change_request, p.name AS project_name FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.project_id IN ${MINE}
      AND t.change_request LIKE '%"pending"%' LIMIT 6`).bind(e).all()).results.map(cparse).filter(t => t.change_request && t.change_request.status === "pending");
  const tips = (await D.prepare("SELECT k FROM client_tips WHERE email=?").bind(e).all()).results.map(r => r.k);
  // what the library still lacks for a clean delivery: a transparent logo, and the colours
  const gap = await D.prepare("SELECT (SELECT COUNT(*) FROM brand_assets WHERE email=?1 AND deleted_at IS NULL AND kind IN ('logo_clear','vector')) AS clear, (SELECT COUNT(*) FROM brand_kits WHERE email=?1 AND colors<>'[]') AS colors").bind(e).first();
  const brandN = (await D.prepare("SELECT (SELECT COUNT(*) FROM brand_assets WHERE email=?1 AND deleted_at IS NULL) + (SELECT COUNT(*) FROM brand_kits WHERE email=?1 AND (colors<>'[]' OR fonts<>'[]' OR style<>'' OR music<>'')) AS n").bind(e).first()).n;
  const waiting = (await D.prepare(`SELECT t.ref, t.title, t.status, p.name AS project_name FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.project_id IN ${MINE}
      AND t.status IN ('info','feedback','final') ORDER BY t.updated_at DESC LIMIT 10`).bind(e).all()).results;
  const bills = await D.prepare("SELECT COUNT(*) AS open, SUM(CASE WHEN due_date<?2 THEN 1 ELSE 0 END) AS overdue FROM invoices WHERE client_email=?1 AND sent_at IS NOT NULL AND status IN ('pending','partial')").bind(e, today()).first();
  return json({ ok: true, projects, counts, tasks, upcoming, waiting, due, delivered, recurring, moves, tips, agreement: await clientAgreement(D, e), brand_n: brandN, brand_gap: { clear: !gap.clear, colors: !gap.colors }, unread: await unreadN(), bills: { open: (bills && bills.open) || 0, overdue: (bills && bills.overdue) || 0 } });
}

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  if (new URL(request.url).searchParams.get("tg") === "hook") return tgHook(ctx);
  const d = await request.json().catch(() => ({}));
  if (["project","review","status","date","dateDecision","deliver","point","pointAdd","studioComment","removeComment","studioFile","removeFile","studioRead","retryNotif","waConfig","waTest","invoice","invoicePay","invoiceUnpay","invoiceStatus","invoiceSend","invoiceRemind","invoiceDelete","notifyPreview","scheduledCancel","rulesGet","rulesSave","pendingSend","pendingSkip","rulesRun","reportCfgGet","reportCfgSave","reportBuild","reportSend","purgePreview","clientPurge","projectPurge","logView","scheduledNow","tplPreview","digestPreview","digestNow","recurring","recurringDelete","recurringRun","sendReport","brandSave","brandAssetDel","clientSave","clientAvatar","taskUnit","taskExtras","taskRename","taskMove","invoiceImportRead","invoiceCover","monthBill","clientTerms","unbilled","creditAdd","creditDel","invoicesPurge","carryInfo","carrySave","clientArchive","studioTask","taskEdit","taskDelete","tgSetup"].includes(d.action)) {
    if (!(await isAdmin(request, env))) return json({ ok: false }, 401);
    ctx.notify = cleanNotify(d.notify);   // the send sheet: channels and time for whatever this action tells the client
    return adminPost(ctx, d);
  }
  const u = await currentUser(request, env); if (!u) return json({ ok: false, error: "login" }, 401);
  if (u.role !== "client") return json({ ok: false, error: "not client" }, 403);
  if (u.mustChange) return json({ ok: false, error: "password" }, 403);   // a temporary password: choose your own first
  const D = await db(env); if (!D) return json({ ok: false, error: "db" }, 503);
  const at = now(), who = { actor: u.email, actor_name: u.name, client_email: u.email };
  if (d.action === "projectNew") {
    const name = clip(d.name, 80); if (!name) return json({ ok: false, error: "name" }, 400);
    const type = ["program","monthly","campaign","design","once","custom"].includes(d.type) ? d.type : "custom";
    if ((await D.prepare("SELECT COUNT(*) AS n FROM projects WHERE client_email=?").bind(u.email).first()).n >= 40) return json({ ok: false, error: "limit" }, 429);
    const id = "p_" + randHex(6);
    await D.prepare("INSERT INTO projects (id, client_email, name, description, type, status, services, start_date, end_date, quota, drive_url, auto_report, created_at, updated_at, cadence) VALUES (?,?,?,?,?,'active','[]',NULL,NULL,NULL,NULL,0,?,?,?)")
      .bind(id, u.email, name, clip(d.description, 1000), type, at, at, cadenceOf(type, d.cadence)).run();
    await act(D, { ...who, project_id: id, kind: "project_created", data: { name, by: "client" } });
    toStudio(ctx, env, "مشروع جديد من " + (u.name || u.email) + " · " + name, "أضاف العميل مشروعاً جديداً في مساحة عمله: " + name);
    return json({ ok: true, id });
  }
  if (d.action === "brand") {
    const hex = /^#[0-9a-f]{6}$/i;
    const colors = (Array.isArray(d.colors) ? d.colors : []).slice(0, 24).map(c => ({ name: clip(c && c.name, 40), hex: String(c && c.hex || "").trim().toUpperCase() })).filter(c => hex.test(c.hex));
    const fonts = (Array.isArray(d.fonts) ? d.fonts : []).slice(0, 12).map(f => ({ name: clip(f && f.name, 60), use: clip(f && f.use, 60) })).filter(f => f.name);
    await D.prepare("INSERT INTO brand_kits (email, colors, fonts, style, music, updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET colors=excluded.colors, fonts=excluded.fonts, style=excluded.style, music=excluded.music, updated_at=excluded.updated_at")
      .bind(u.email, JSON.stringify(colors), JSON.stringify(fonts), clip(d.style, 1500), clip(d.music, 1500), at).run();
    return json({ ok: true, brand: await brandOf(D, u.email) });
  }
  if (d.action === "brandDel") {
    const a = await D.prepare("SELECT * FROM brand_assets WHERE id=? AND email=? AND deleted_at IS NULL").bind(clip(d.id, 40), u.email).first(); if (!a) return json({ ok: false }, 404);
    await D.prepare("UPDATE brand_assets SET deleted_at=? WHERE id=?").bind(at, a.id).run();
    if (env.R2) await env.R2.delete(a.key).catch(() => {});
    return json({ ok: true });
  }
  if (d.action === "extrasDecide") {
    const t = parse(await myTask(D, u.email, clip(d.task, 20))); if (!t || !t.extras || t.extras.state !== "pending") return json({ ok: false }, 404);
    const yes = d.decision === "accept"; t.extras.state = yes ? "accepted" : "declined"; t.extras.at = at;
    await D.prepare("UPDATE tasks SET extras=?, updated_at=? WHERE id=?").bind(JSON.stringify(t.extras), at, t.id).run();
    await act(D, { ...who, client_email: t.client_email, project_id: t.project_id, task_id: t.id, kind: "extras_decided", data: { ref: t.ref, accepted: yes } });
    toStudio(ctx, env, (yes ? "وافق العميل على الإضافة " : "طلب العميل الالتزام بالإطار المتفق عليه ") + t.ref + " — " + (u.name || u.email), t.title + "\n" + t.extras.items.map(x => x.name + ": " + x.amount).join("\n"));
    return json({ ok: true, state: t.extras.state });
  }
  if (d.action === "tip") { if (!["welcome","player","brandgap"].includes(d.k)) return json({ ok: false }, 400);
    await D.prepare("INSERT OR IGNORE INTO client_tips (email, k, at) VALUES (?, ?, ?)").bind(u.email, d.k, at).run(); return json({ ok: true }); }
  if (d.action === "read") {
    if (d.all) await D.prepare("UPDATE notifications SET read_at=? WHERE recipient=? AND read_at IS NULL").bind(at, u.email).run();
    else for (const id of (Array.isArray(d.ids) ? d.ids : []).slice(0, 100).map(Number).filter(Number.isInteger))
      await D.prepare("UPDATE notifications SET read_at=? WHERE id=? AND recipient=? AND read_at IS NULL").bind(at, id, u.email).run();
    return json({ ok: true });
  }
  if (d.action === "pushSub") {
    const s2 = d.sub || {}, k = s2.keys || {}; if (!okEndpoint(s2.endpoint) || !/^[\w-]{80,100}$/.test(k.p256dh || "") || !/^[\w-]{16,32}$/.test(k.auth || "")) return json({ ok: false, error: "sub" }, 400);
    const n = (await D.prepare("SELECT COUNT(*) AS n FROM push_subs WHERE email=?").bind(u.email).first()).n; if (n >= 10) await D.prepare("DELETE FROM push_subs WHERE id=(SELECT id FROM push_subs WHERE email=? ORDER BY id LIMIT 1)").bind(u.email).run();
    await D.prepare("INSERT INTO push_subs (email, endpoint, p256dh, auth, ua, created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET email=excluded.email, p256dh=excluded.p256dh, auth=excluded.auth")
      .bind(u.email, s2.endpoint, k.p256dh, k.auth, clip(request.headers.get("user-agent"), 160), at).run();
    return json({ ok: true });
  }
  if (d.action === "pushUnsub") { await D.prepare("DELETE FROM push_subs WHERE email=? AND endpoint=?").bind(u.email, String(d.endpoint || "")).run(); return json({ ok: true }); }
  if (d.action === "pushTest" || d.action === "tgTest") {
    const en = u.lang === "en", body = en ? "Notifications are on. You'll hear from us here when something changes in your workspace." : "الإشعارات تعمل. ستصلك هنا تحديثات مساحة العمل أولاً بأول.", url = SITE + (en ? "/en" : "") + "/workspace#w/settings";
    if (d.action === "tgTest") { const l = await D.prepare("SELECT chat_id FROM tg_links WHERE email=?").bind(u.email).first(); if (!l) return json({ ok: false, error: "not linked" }, 409);
      const r = await tgSend(env, l.chat_id, "✦ Eyeblink Studio\n\n" + body); return json({ ok: r.ok, error: r.error }); }
    const subs = (await D.prepare("SELECT * FROM push_subs WHERE email=?").bind(u.email).all()).results; if (!subs.length) return json({ ok: false, error: "no device" }, 409);
    let ok = 0; for (const sub of subs) if ((await pushSend(D, sub, { title: "Eyeblink Studio", body, url, tag: "test", lang: en ? "en" : "ar", dir: en ? "ltr" : "rtl" }).catch(() => ({}))).ok) ok++;
    return json({ ok: ok > 0, sent: ok });
  }
  if (d.action === "tgLink") { const conf = await tgConf(env); if (!conf || !conf.bot || !tgTok(env)) return json({ ok: false, error: "tg off" }, 409);
    const code = randHex(12); await env.EB.put("tglink:" + code, u.email, { expirationTtl: 1800 });
    return json({ ok: true, url: "https://t.me/" + conf.bot + "?start=" + code }); }
  if (d.action === "tgUnlink") { const l = await D.prepare("SELECT chat_id FROM tg_links WHERE email=?").bind(u.email).first();
    if (l) { await D.prepare("DELETE FROM tg_links WHERE email=?").bind(u.email).run(); await act(D, { ...who, kind: "tg_unlinked", data: {} }); }
    return json({ ok: true }); }
  if (d.action === "prefs") {
    const cur = await prefsOf(D, u.email), pick = (src, c, dflt) => src && typeof src === "object" && c in src ? !!src[c] : dflt;
    const ec = Object.fromEntries(CATS.map(c => [c, ESSENTIAL.includes(c) || pick(d.email_cats, c, cur.email_cats[c])])), wc = Object.fromEntries(CATS.map(c => [c, pick(d.wa_cats, c, cur.wa_cats[c])]));
    const pcs = Object.fromEntries(CATS.map(c => [c, pick(d.push_cats, c, cur.push_cats[c])])), tcs = Object.fromEntries(CATS.map(c => [c, pick(d.tg_cats, c, cur.tg_cats[c])]));
    let phone = cur.wa_phone || null, cAt = cur.wa_consent_at, wAt = cur.wa_withdrawn_at, logKind = null;
    if (d.wa_consent === true) {
      const np = normPhone(d.wa_phone); if (!np) return json({ ok: false, error: "phone" }, 400);
      if (!cur.consent || np !== cur.wa_phone) { phone = np; cAt = at; wAt = null; logKind = "wa_consent"; }   // a new number needs a fresh consent
    } else if (d.wa_consent === false && cur.consent) { wAt = at; logKind = "wa_withdrawn"; }
    await D.prepare(`INSERT INTO notify_prefs (email, email_cats, wa_cats, push_cats, tg_cats, wa_phone, wa_consent_at, wa_consent_v, wa_withdrawn_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(email) DO UPDATE SET email_cats=excluded.email_cats, wa_cats=excluded.wa_cats, push_cats=excluded.push_cats, tg_cats=excluded.tg_cats, wa_phone=excluded.wa_phone, wa_consent_at=excluded.wa_consent_at,
      wa_consent_v=excluded.wa_consent_v, wa_withdrawn_at=excluded.wa_withdrawn_at, updated_at=excluded.updated_at`)
      .bind(u.email, JSON.stringify(ec), JSON.stringify(wc), JSON.stringify(pcs), JSON.stringify(tcs), phone, cAt, cAt ? CONSENT_V : null, wAt, at).run();
    if (logKind) await act(D, { ...who, kind: logKind, data: { phone: phone ? phone.replace(/\d(?=\d{4})/g, "•") : undefined, v: CONSENT_V } });
    return json({ ok: true, prefs: await prefsOf(D, u.email) });
  }

  if (d.action === "task" || d.action === "tasks") {
    const p = d.project === SINGLE ? await singlesOf(D, u.email) : await myProject(D, u.email, clip(d.project, 40)); if (!p) return json({ ok: false, error: "project" }, 404);
    if (p.status !== "active") return json({ ok: false, error: "project closed" }, 409);
    const items = d.action === "tasks" ? (Array.isArray(d.items) ? d.items.slice(0, 10) : []) : [d];
    if (!items.length) return json({ ok: false, error: "title" }, 400);
    for (let k = 0; k < items.length; k++) {          // check everything first: either all tasks are created or none
      const x = items[k] || {}; if (!clip(x.title, 140)) return json({ ok: false, error: "title", index: k }, 400);
      const rd = clip(x.requested_date, 10); if (rd && (!isDate(rd) || rd < today())) return json({ ok: false, error: "date", index: k }, 400);
    }
    const n = (await D.prepare("SELECT COUNT(*) AS n FROM tasks WHERE client_email=? AND created_at>=?").bind(u.email, today()).first()).n;
    if (n + items.length > 40) return json({ ok: false, error: "too many attempts" }, 429);
    let used = p.quota ? await quotaUse(D, p.id) : 0; const made = [];
    const lib = items.some(x => x.brand_lib) ? await brandOf(D, p.client_email) : null, libLinks = lib ? lib.assets.filter(a => a.kind !== "other").map(a => ({ label: (u.lang === "en" ? "Brand library · " : "مكتبة الهوية · ") + a.title, url: a.url })) : [];
    const ag = p.in_pkg !== 0 ? await agreementOf(D, p.client_email) : null;
    for (const x of items) {
      const title = clip(x.title, 140), rd = clip(x.requested_date, 10), mo = rd ? cleanMoment(x.requested_at, x.requested_tz) : null, id = "t_" + randHex(8), ref = await newRef(D), pr = PRIORITIES.includes(x.priority) ? x.priority : "normal", brief = cleanBrief(x.brief && lib && x.brand_lib ? { ...x.brief, brand: brandBrief(lib, u.lang !== "en") } : lib && x.brand_lib ? { brand: brandBrief(lib, u.lang !== "en") } : x.brief);
      const over = p.quota && used >= p.quota ? 1 : 0; used++;   // flagged for the studio, never blocked
      await D.prepare(`INSERT INTO tasks (id, ref, project_id, client_email, title, type, description, details, notes, priority, requested_date, status, links, brief, over_quota, created_by, created_at, updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,'new',?,?,?,?,?,?)`).bind(id, ref, p.id, p.client_email, title, clip(x.type, 60), clip(x.description, 4000), clip(x.details, 6000), clip(x.notes, 3000), pr, rd || null,
        JSON.stringify(cleanLinks((Array.isArray(x.links) ? x.links : []).concat(x.brand_lib ? libLinks : []))), brief ? JSON.stringify(brief) : null, over, u.email, at, at).run();
      if (mo) await D.prepare("UPDATE tasks SET requested_at=?, requested_tz=? WHERE id=?").bind(mo.at, mo.tz, id).run();
      const un = unitOf(ag && ag.terms, x.type); if (un) await D.prepare("UPDATE tasks SET unit=? WHERE id=?").bind(un.id, id).run();
      await act(D, { ...who, client_email: p.client_email, project_id: p.id, task_id: id, kind: "task_created", data: { ref, title, requested_date: rd || null, priority: pr } });
      made.push({ id, ref, title, rd: mo ? momentText(mo.at, "Asia/Damascus") : rd, pr, over: !!over });
    }
    await D.prepare("UPDATE projects SET updated_at=? WHERE id=?").bind(at, p.id).run();
    const line = m => m.ref + " — " + m.title + (m.rd ? " · " + m.rd : "") + (m.pr !== "normal" ? " · " + ({ high: "عالية", urgent: "عاجلة" })[m.pr] : "") + (m.over ? " · ⚠️ خارج الحصة" : "");
    if (made.length === 1) toStudio(ctx, env, "مهمة جديدة " + made[0].ref + " — " + u.name, made[0].title + "\nالمشروع: " + p.name + (made[0].rd ? "\nالموعد المطلوب: " + made[0].rd : "") + (made[0].pr !== "normal" ? "\nالأولوية: " + ({ high: "عالية", urgent: "عاجلة" })[made[0].pr] : "") + (made[0].over ? "\n⚠️ خارج الحصة الشهرية (" + used + " من " + p.quota + ")" : "") + "\n\nافتحها: " + adminLink(made[0].ref));
    else toStudio(ctx, env, made.length + " مهام جديدة " + made[0].ref + " — " + u.name, "المشروع: " + p.name + "\n\n" + made.map(line).join("\n") + "\n\n" + SITE + "/admin/#tasks");
    return d.action === "task" ? json({ ok: true, ref: made[0].ref, over_quota: made[0].over }) : json({ ok: true, refs: made.map(m => m.ref), ids: made.map(m => m.id), over_quota: made.filter(m => m.over).length });
  }
  if (d.action === "comment" && d.scope === "project") {
    const p = await myProject(D, u.email, clip(d.project, 40)); if (!p) return json({ ok: false, error: "project" }, 404);
    return addComment(ctx, D, { scope: "project", project: p, author: u.email, author_name: u.name, body: d.body, links: d.links, client: true });
  }
  if (d.action === "deleteComment") {
    const c = await D.prepare(`SELECT * FROM comments WHERE id=?2 AND deleted_at IS NULL AND author=?1 AND project_id IN ${MINE}`).bind(u.email, clip(d.id, 40)).first();
    if (!c) return json({ ok: false }, 404);
    await D.prepare("UPDATE comments SET deleted_at=? WHERE id=?").bind(at, c.id).run(); return json({ ok: true });
  }
  if (d.action === "file") {
    const p = await myProject(D, u.email, clip(d.project, 40)); if (!p) return json({ ok: false, error: "project" }, 404);
    return addFile(ctx, D, { project: p, by: u.email, by_name: u.name, d });
  }
  if (d.action === "deleteFile") {
    const f = await D.prepare(`SELECT * FROM files WHERE id=?2 AND deleted_at IS NULL AND added_by=?1 AND project_id IN ${MINE}`).bind(u.email, clip(d.id, 40)).first();
    if (!f) return json({ ok: false }, 404);
    await D.prepare("UPDATE files SET deleted_at=? WHERE id=?").bind(at, f.id).run();
    if (env.R2 && f.url.startsWith(SITE + "/api/up/")) await env.R2.delete(f.url.slice(SITE.length + 8)).catch(() => {});
    await act(D, { ...who, client_email: f.client_email, project_id: f.project_id, kind: "file_removed", data: { title: f.title } });
    return json({ ok: true });
  }
  const t = parse(await myTask(D, u.email, clip(d.task, 12))); if (!t) return json({ ok: false, error: "task" }, 404);
  const tw = { ...who, client_email: t.client_email, project_id: t.project_id, task_id: t.id };
  if (d.action === "comment") return addComment(ctx, D, { scope: "task", task: t, author: u.email, author_name: u.name, body: d.body, links: d.links, client: true });
  if (d.action === "decide") {
    const dl = parseD(await D.prepare("SELECT * FROM deliverables WHERE task_id=? ORDER BY version DESC LIMIT 1").bind(t.id).first() || {});
    if (!dl.id || dl.id !== clip(d.deliverable, 40) || dl.status !== "sent" || !["feedback","final"].includes(t.status)) return json({ ok: false, error: "state" }, 409);
    const note = clip(d.note, 3000);
    if (d.decision === "approve") {
      const to = dl.is_final ? "completed" : "progress";
      const kept = cleanPoints(d.points);
      await D.prepare("UPDATE deliverables SET status='approved', decision_note=?, decided_at=?, decided_by=?" + (kept.length ? ", points=?" : "") + " WHERE id=?").bind(...[note, at, u.email].concat(kept.length ? [JSON.stringify(dl.points.filter(p => p.by === "studio").concat(kept))] : [], [dl.id])).run();
      await D.prepare("UPDATE tasks SET status=?, updated_at=?" + (to === "completed" ? ", completed_at=?" : "") + " WHERE id=?").bind(...[to, at].concat(to === "completed" ? [at] : []), t.id).run();
      await act(D, { ...tw, kind: "approved", data: { label: dl.label, final: dl.is_final, note: note || undefined } });
      await act(D, { ...tw, kind: "status", data: { from: t.status, to } });
      toStudio(ctx, env, (dl.is_final ? "العميل وافق على التسليم النهائي " : "العميل وافق على النسخة " + dl.label + " ") + t.ref, u.name + " · " + t.title + (note ? "\n" + note : "") + (dl.is_final ? "\n\nأصبحت المهمة مكتملة." : "\n\nيمكنك تجهيز التسليم النهائي.") + "\n\n" + adminLink(t.ref));
      return json({ ok: true, status: to });
    }
    if (d.decision === "changes") {
      const points = cleanPoints(d.points); if (!points.length && !note) return json({ ok: false, error: "text" }, 400);
      // the studio's own notes on this version (internal or not) stay; the client's are added after them
      await D.prepare("UPDATE deliverables SET status='changes', points=?, decision_note=?, decided_at=?, decided_by=? WHERE id=?").bind(JSON.stringify(dl.points.filter(p => p.by === "studio").concat(points)), note, at, u.email, dl.id).run();
      await D.prepare("UPDATE tasks SET status='revision', updated_at=? WHERE id=?").bind(at, t.id).run();
      const round = (await D.prepare("SELECT COUNT(*) AS n FROM deliverables WHERE task_id=? AND status='changes'").bind(t.id).first()).n;
      await act(D, { ...tw, kind: "changes_requested", data: { label: dl.label, points: points.length, round, note: note || undefined } });
      await act(D, { ...tw, kind: "status", data: { from: t.status, to: "revision" } });
      later(ctx, forwardToTeam(env, t, dl.label, points, note));
      toStudio(ctx, env, "تعديلات مطلوبة على " + dl.label + " · " + t.ref + " (جولة " + round + ")", u.name + " · " + t.title + "\n\n" + points.map((x, i) => (i + 1) + ". " + (x.t ? "[" + x.t + "] " : "") + x.text).join("\n") + (note ? "\n\n" + note : "") + "\n\n" + adminLink(t.ref));
      return json({ ok: true, status: "revision", round });
    }
    return json({ ok: false }, 400);
  }
  if (d.action === "reply") {
    if (t.status !== "info") return json({ ok: false, error: "state" }, 409);
    const text = clip(d.text, 4000), links = cleanLinks(d.links); if (!text && !links.length) return json({ ok: false, error: "text" }, 400);
    await D.prepare("UPDATE tasks SET status='review', links=?, updated_at=? WHERE id=?").bind(JSON.stringify(t.links.concat(links).slice(0, 24)), at, t.id).run();
    await act(D, { ...tw, kind: "info_provided", data: { text, links } });
    await act(D, { ...tw, kind: "status", data: { from: "info", to: "review" } });
    toStudio(ctx, env, "ردّ العميل على طلب المعلومات " + t.ref, u.name + ": " + (text || "—") + "\n\n" + adminLink(t.ref));
    return json({ ok: true });
  }
  if (d.action === "dateChange") {
    if (!["accepted","progress","feedback","revision"].includes(t.status) || !t.confirmed_date) return json({ ok: false, error: "state" }, 409);
    if (t.change_request && t.change_request.status === "pending") return json({ ok: false, error: "pending" }, 409);
    const date = clip(d.date, 10); if (!isDate(date) || date < today()) return json({ ok: false, error: "date" }, 400);
    const mo = cleanMoment(d.date_at, d.date_tz), cr = { date, reason: clip(d.reason, 1500), at, status: "pending", ...(mo ? { date_at: mo.at, date_tz: mo.tz } : {}) };
    await D.prepare("UPDATE tasks SET change_request=?, updated_at=? WHERE id=?").bind(JSON.stringify(cr), at, t.id).run();
    await act(D, { ...tw, kind: "date_change_requested", data: { date, reason: cr.reason, current: t.confirmed_date } });
    toStudio(ctx, env, "طلب تغيير موعد " + t.ref, u.name + " يطلب تغيير الموعد إلى " + (mo ? momentText(mo.at, "Asia/Damascus") : date) + " بدلاً من " + t.confirmed_date + (cr.reason ? "\nالسبب: " + cr.reason : "") + "\n\n" + adminLink(t.ref));
    return json({ ok: true });
  }
  if (d.action === "cancel") {
    if (!["new","review","info"].includes(t.status)) return json({ ok: false, error: "state" }, 409);
    await D.prepare("UPDATE tasks SET status='cancelled', updated_at=? WHERE id=?").bind(at, t.id).run();
    await act(D, { ...tw, kind: "status", data: { from: t.status, to: "cancelled" } });
    toStudio(ctx, env, "العميل ألغى المهمة " + t.ref, u.name + " ألغى «" + t.title + "» قبل القبول.");
    return json({ ok: true });
  }
  return json({ ok: false }, 400);
}
