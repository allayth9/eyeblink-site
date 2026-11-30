// What a client reads in their workspace: the home screen, or the one screen a request names.
import { json, siteSettings, brandKit, brandZip } from "../../shared.js";
import { OPEN, now, today, clip, parse, parseP, parseA, forClient, MINE, myProject, myTask, brandOf, monthOf, isMonth, quotaUse, htmlRes } from "../core.js";
import { forClientP, clientAgreement, creditOf } from "../agreement.js";
import { parseI, invoiceWork, workBadges, billPage, invoiceOf } from "../billing.js";
import { monthReport, reportPage, periodPage } from "../reports.js";
import { CATS, prefsOf, waConfig, waReady, vapid, tgTok, tgConf } from "../notify.js";
import { deliverablesOf, commentsOf, spaceOf } from "../space.js";
// what a client receives about a task: everything but the studio's internal fields
function cparse(t){ t = parse(t); if (t) delete t.assignee; return t; }
export async function clientGet({ env, q, u, D }) {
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
