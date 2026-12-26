// What runs by itself, on ordinary traffic: recurring tasks, the automatic messages (rules), the studio's morning
// digest, the clients' period reports, and the sweep that starts them all.
// (Part of /api/work: see core.js for the order of the parts.)
import { randHex, SITE, h, siteSettings, sendMail, telegram, mail, notifyStudio, fmt, later, rulesOf } from "../shared.js";
import { db } from "../db.js";
import { now, today, isDate, clip, parse, newRef, act, gulf } from "./core.js";
import { parseI, invoiceArgs } from "./billing.js";
import { monthReport, prevMonth, rcfgOf, rNext, rPeriod, reportArgs, makeReport } from "./reports.js";
import { tellAdmin, tellClient, teamMail, retryRow } from "./notify.js";
function addDays(d, n){ const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
function nextRun(after, every, dow, dom){
  const x = new Date(after + "T12:00:00Z");
  if (every === "week") { do { x.setUTCDate(x.getUTCDate() + 1); } while (x.getUTCDay() !== (+dow || 0)); return x.toISOString().slice(0, 10); }
  const day = Math.min(28, Math.max(1, +dom || 1)); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + 1); x.setUTCDate(day); return x.toISOString().slice(0, 10);
}
export function firstRun(start, every, dow, dom){ const t = isDate(start) ? start : today();
  if (every === "week") { const x = new Date(t + "T12:00:00Z"); while (x.getUTCDay() !== (+dow || 0)) x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); }
  const day = Math.min(28, Math.max(1, +dom || 1)), x = new Date(t + "T12:00:00Z"); if (x.getUTCDate() > day) { x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + 1); } x.setUTCDate(day); return x.toISOString().slice(0, 10); }
// make the task of one recurring template (status "accepted": it is part of the agreement), then move the template to its next date
export async function runRecurring(ctx, env, D, r, on){
  const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(r.project_id).first(); if (!p || p.status !== "active") return null;
  const at = now(), id = "t_" + randHex(8), ref = await newRef(D), due = addDays(on, Math.max(0, Math.min(90, +r.due_days || 0))), title = clip(r.title + " · " + on, 140);
  await D.prepare(`INSERT INTO tasks (id, ref, project_id, client_email, title, type, description, priority, requested_date, confirmed_date, status, links, recurring, created_by, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,'normal',?,?,'accepted','[]',?,'studio',?,?)`).bind(id, ref, p.id, p.client_email, title, r.type || "", r.description || "", due, due, r.id, at, at).run();
  await D.prepare("UPDATE projects SET updated_at=? WHERE id=?").bind(at, p.id).run();
  await act(D, { actor: "studio", actor_name: "Eyeblink Studio", client_email: p.client_email, project_id: p.id, task_id: id, kind: "task_created", data: { ref, title, recurring: true, confirmed_date: due } });
  let nx = nextRun(on, r.every, r.dow, r.dom); while (nx <= today()) nx = nextRun(nx, r.every, r.dow, r.dom);   // missed runs are not replayed
  await D.prepare("UPDATE recurring SET next_run=?, runs=runs+1, last_ref=?, updated_at=? WHERE id=?").bind(nx, ref, at, r.id).run();
  const pr = later(ctx, tellAdmin(ctx, env, { client_email: p.client_email, ref, title, confirmed_date: due, status: "accepted" }, "recurring", {})); if (pr) await pr;   // the sweep has no waitUntil of its own
  return ref;
}
export async function sendReport(ctx, env, D, p, month){
  const R = await monthReport(D, p, month);
  await tellAdmin(ctx, env, { client_email: p.client_email, ref: "", title: p.name }, "report", { hash: "#w/p/" + p.id + "/report/" + month, report: R, name: p.name, month });
  await D.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind("rep:" + p.id + ":" + month, now()).run();
  return R;
}
// a message that waits (for the studio's yes in Today, or for the hour it was given) goes only while its reason stands: the invoice is still
// owed, the version unanswered, the details missing. An invoice that changed since is let go too, and the rules ask again with its new numbers
export async function dropStale(D){
  const at = now(), TASK = s => "SELECT id FROM tasks WHERE status IN (" + s + ")";
  const gone = (await D.prepare(`SELECT id, rule, key FROM pending_sends p WHERE done_at IS NULL AND (
      (rule IN ('invSoon','invDue','invFollow') AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.id=p.key AND i.status IN ('pending','partial') AND i.sent_at IS NOT NULL AND i.updated_at<=p.created_at AND (p.rule<>'invSoon' OR i.due_date>=?)))
      OR (rule='review' AND key NOT IN (SELECT id FROM deliverables WHERE status='sent' AND task_id IN (${TASK("'feedback','final'")})))
      OR (rule='info' AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.status='info' AND p.key=t.id||':'||t.updated_at)))`).bind(gulf().toISOString().slice(0, 10)).all()).results;
  await D.batch([...gone.flatMap(p => [D.prepare("UPDATE pending_sends SET done_at=?, outcome='stale' WHERE id=? AND done_at IS NULL").bind(at, p.id), D.prepare("DELETE FROM rule_log WHERE rule=? AND key=? AND outcome='asked'").bind(p.rule, p.key)]),
    D.prepare(`UPDATE scheduled_sends SET cancelled_at=? WHERE sent_at IS NULL AND cancelled_at IS NULL AND (
      (kind IN ('invoiceSoon','invoiceDue','invoiceFollow') AND json_extract(extra,'$.no') NOT IN (SELECT no FROM invoices WHERE status IN ('pending','partial')))
      OR (kind='invoice' AND json_extract(extra,'$.no') IN (SELECT no FROM invoices WHERE status='cancelled'))
      OR (kind='reviewWaiting' AND json_extract(t,'$.id') NOT IN (${TASK("'feedback','final'")})) OR (kind='infoWaiting' AND json_extract(t,'$.id') NOT IN (${TASK("'info'")})))`).bind(at)]);
}
// a scheduled message, when its hour comes: an invoice is read again, so it says what is owed today
export async function sendScheduled(env, D, r){
  let t = JSON.parse(r.t), extra = JSON.parse(r.extra);
  if (/^invoice(Soon|Due|Follow)?$/.test(r.kind)) { const row = await D.prepare("SELECT i.*, p.name AS project_name FROM invoices i LEFT JOIN projects p ON p.id=i.project_id WHERE i.no=?").bind(extra.no || "").first();
    if (row) { const a = invoiceArgs(parseI(row), r.kind); t = a.t; extra = { ...a.extra, ch: extra.ch, studioNote: extra.studioNote }; } }
  return tellClient(env, t, r.kind, extra);
}
// ---- automatic messages (Phase 3): each rule fires once per item (rule_log), inside the quiet hours (Gulf time),
// at most one message a day per client (the next run sends the rest). "ask" rules wait in Today (pending_sends). ----
export async function runRules(env, D, force, dry){
  const R = await rulesOf(env), g = gulf(), hr = g.getUTCHours(), td = g.toISOString().slice(0, 10);
  if (!force && (hr < R.quiet.from || hr >= R.quiet.to || (R.quiet.fri && g.getUTCDay() === 5))) return { quiet: true };
  if (!force) { const last = await D.prepare("SELECT v FROM meta WHERE k='rsweep'").first(); if (last && Date.now() - +last.v < 3600e3) return { wait: true };
    await D.prepare("INSERT INTO meta (k, v) VALUES ('rsweep', ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(Date.now())).run();
    await D.prepare("UPDATE notify_log SET payload=NULL WHERE status='sent' AND payload IS NOT NULL AND at<?").bind(new Date(Date.now() - 60 * 864e5).toISOString()).run(); }
  if (!dry) await dropStale(D);
  const dayStart = new Date(Date.parse(td + "T00:00:00Z") - 4 * 3600e3).toISOString(), out = [];
  const told = new Set((await D.prepare("SELECT DISTINCT recipient FROM rule_log WHERE at>=? AND outcome='sent'").bind(dayStart).all()).results.map(r => r.recipient));
  const got = async (rule, key) => (await D.prepare("SELECT outcome, at FROM rule_log WHERE rule=? AND key=?").bind(rule, key).first()) || null;
  const mark = (rule, key, who, outcome) => D.prepare("INSERT OR IGNORE INTO rule_log (rule, key, recipient, at, outcome) VALUES (?,?,?,?,?)").bind(rule, key, who || "", now(), outcome || "sent").run();
  const day = n => new Date(Date.parse(td + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  const on = k => R.rules[k].mode !== "off", N = k => R.rules[k].days, cut = n => new Date(Date.now() - n * 864e5).toISOString();
  const client = async (rule, key, t, kind, extra, title, sub) => {
    if (!on(rule) || await got(rule, key)) return; const who = String(t.client_email || "").toLowerCase();
    if (dry) { if (R.rules[rule].mode === "auto") out.push({ rule, kind, who, title: t.title || extra.no || "" }); return; }
    if (R.rules[rule].mode === "ask") {
      await D.prepare("INSERT INTO pending_sends (rule, key, recipient, kind, t, extra, title, sub, created_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(rule, key, who, kind, JSON.stringify(t), JSON.stringify(extra), title, sub || "", now()).run();
      await mark(rule, key, who, "asked"); out.push(rule + ":ask"); return; }
    if (told.has(who)) return;   // one a day per client; this one goes on the next run
    told.add(who); await mark(rule, key, who); await tellClient(env, t, kind, extra).catch(() => {}); out.push(rule + ":" + key); };
  const studio = async (rule, key, subject, text, link) => {
    if (!on(rule) || await got(rule, key)) return; if (dry) { out.push({ rule, kind: rule, who: "studio", title: subject }); return; } await mark(rule, key, "studio");
    try { await D.prepare("INSERT INTO notifications (recipient, kind, cat, link, data, created_at) VALUES ('studio','event','studio',?,?,?)").bind(link || "#today", JSON.stringify({ subject, text }), now()).run(); } catch {}
    await notifyStudio(env, subject, text).catch(() => {}); out.push(rule + ":" + key); };
  // invoices: after the due date first (the most pressing), then the final follow-up, the studio's personal touch, and before the due date
  const inv = (await D.prepare("SELECT i.*, p.name AS project_name, c.name AS client_name FROM invoices i LEFT JOIN projects p ON p.id=i.project_id LEFT JOIN clients c ON c.email=i.client_email WHERE i.status IN ('pending','partial') AND i.sent_at IS NOT NULL AND i.due_date IS NOT NULL ORDER BY i.due_date LIMIT 200").all()).results;
  for (const row of inv) { const x = parseI(row), a = k => invoiceArgs(x, k), who = row.client_name || x.client_email;
    if (x.due_date <= day(-N("invDue"))) {
      if (x.reminded_at && x.reminded_at.slice(0, 10) >= x.due_date && !(await got("invDue", x.id))) await mark("invDue", x.id, x.client_email, "earlier");   // reminded before the rules (or by hand)
      else { const A = a("invoiceDue"); await client("invDue", x.id, A.t, "invoiceDue", A.extra); } }
    if (x.due_date <= day(-N("invFollow")) && await got("invDue", x.id)) { const A = a("invoiceFollow");
      await client("invFollow", x.id, A.t, "invoiceFollow", A.extra, "متابعة أخيرة بالفاتورة " + x.no, who + " · المتبقي " + fmt(x.balance, x.currency)); }
    const fu = await got("invFollow", x.id);   // the personal touch counts from when the final follow-up actually went (or was skipped), not from the due date
    if (fu && fu.outcome !== "asked" && fu.at <= cut(N("invPersonal")))
      await studio("invPersonal", x.id, "فاتورة تحتاج متابعة شخصية · " + x.no, x.no + " · " + who + " · " + fmt(x.balance, x.currency) + " · بعد متابعتين", "#billing");
    if (x.due_date >= td && x.due_date <= day(N("invSoon"))) { const A = a("invoiceSoon"); await client("invSoon", x.id, A.t, "invoiceSoon", A.extra); } }
  // a version the client has not answered
  const rv = (await D.prepare("SELECT t.*, d.id AS did, d.label AS dlabel, d.is_final AS dfin FROM tasks t JOIN deliverables d ON d.task_id=t.id WHERE t.status IN ('feedback','final') AND d.status='sent' AND d.created_at<=? AND d.version=(SELECT MAX(version) FROM deliverables WHERE task_id=t.id) LIMIT 100").bind(cut(N("review"))).all()).results;
  for (const t of rv) await client("review", t.did, parse(t), "reviewWaiting", { label: t.dlabel, final: !!t.dfin }, "تذكير بمراجعة " + t.dlabel + " · " + t.ref, t.title);
  // details the studio asked for and has not received
  const inf = (await D.prepare("SELECT * FROM tasks WHERE status='info' AND updated_at<=? LIMIT 100").bind(cut(N("info"))).all()).results;
  for (const t of inf) await client("info", t.id + ":" + t.updated_at, parse(t), "infoWaiting", { note: t.studio_note || "" }, "تذكير بالتفاصيل المطلوبة · " + t.ref, t.title);
  // the team (KV): due tomorrow, past due, and internal reviews waiting for the studio
  if (!dry && (on("teamSoon") || on("teamLate") || on("qcWait"))) {
    const tt = [], members = {}; let c; do { const r = await env.EB.list({ prefix: "ttask:", cursor: c }); for (const k of r.keys) { try { tt.push(JSON.parse(await env.EB.get(k.name))); } catch {} } c = r.list_complete ? null : r.cursor; } while (c);
    const mem = async e => members[e] !== undefined ? members[e] : (members[e] = await env.EB.get("member:" + e).then(v => v ? JSON.parse(v) : null).catch(() => null));
    for (const t of tt) { if (!t || !t.member) continue; const open = ["assigned", "progress", "changes"].includes(t.status);
      if (open && t.due && t.due >= td && t.due <= day(N("teamSoon")) && on("teamSoon") && !(await got("teamSoon", t.id + ":" + t.due))) { const m = await mem(t.member);
        if (m && m.status === "active") { await mark("teamSoon", t.id + ":" + t.due, m.email); await sendMail(env, m.email, ...teamMail("soon", m, t)); out.push("teamSoon:" + t.id); } }
      if (open && t.due && t.due <= day(-N("teamLate")) && on("teamLate") && !(await got("teamLate", t.id + ":" + t.due))) { const m = await mem(t.member);
        if (m && m.status === "active") { await mark("teamLate", t.id + ":" + t.due, m.email); await sendMail(env, m.email, ...teamMail("late", m, t));
          try { await notifyStudio(env, "مهمة متأخرة لدى " + (m.name || m.email), t.title + " · كان موعدها " + t.due); } catch {} out.push("teamLate:" + t.id); } }
      const lv = (t.versions || []).slice(-1)[0];
      if (t.status === "qc" && lv && lv.at <= cut(N("qcWait"))) { const m = await mem(t.member);
        await studio("qcWait", t.id + ":" + lv.at, "تسليم داخلي بانتظار مراجعتك", t.title + " · من " + ((m && m.name) || t.member), "#team"); } }
  }
  return { sent: out };
}

// ---- the studio's morning digest (Phase 4): what waits for a decision, what happens today, what happened yesterday ----
export async function digestData(env, D){
  const g = gulf(), td = g.toISOString().slice(0, 10), yd = new Date(Date.parse(td + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
  const yStart = new Date(Date.parse(yd + "T00:00:00Z") - 4 * 3600e3).toISOString(), tStart = new Date(Date.parse(td + "T00:00:00Z") - 4 * 3600e3).toISOString();
  const wait = [], today = [], yest = [];
  for (const p of (await D.prepare("SELECT title, sub FROM pending_sends WHERE done_at IS NULL ORDER BY id LIMIT 10").all()).results) wait.push([p.title, p.sub]);
  const tt = []; let c; do { const r = await env.EB.list({ prefix: "ttask:", cursor: c }); for (const k of r.keys) { try { tt.push(JSON.parse(await env.EB.get(k.name))); } catch {} } c = r.list_complete ? null : r.cursor; } while (c);
  for (const t of tt) { if (!t) continue; if (t.status === "qc") wait.push(["تسليم داخلي بانتظار مراجعتك: " + t.title, ""]);
    if (t.due === td && ["assigned", "progress", "changes"].includes(t.status)) today.push(["تسليم من الفريق: " + t.title, ""]); }
  c = null; do { const r = await env.EB.list({ prefix: "order:", cursor: c }); for (const k of r.keys) { try { const o = JSON.parse(await env.EB.get(k.name)); if (o && o.status === "new" && !o.demo && o.createdAt >= yStart) wait.push(["طلب جديد من الموقع" + (o.packageName ? ": " + o.packageName : ""), o.name || ""]); } catch {} } c = r.list_complete ? null : r.cursor; } while (c);
  for (const t of (await D.prepare("SELECT t.title, p.name AS pn FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.confirmed_date=? AND t.status NOT IN ('completed','rejected','cancelled') LIMIT 10").bind(td).all()).results) today.push(["تسليم: " + t.title, t.pn]);
  for (const x of (await D.prepare("SELECT no, total, currency FROM invoices WHERE due_date=? AND status IN ('pending','partial') AND sent_at IS NOT NULL LIMIT 10").bind(td).all()).results) today.push(["فاتورة تستحق اليوم: " + x.no, fmt(x.total, x.currency)]);
  const sent = (await D.prepare("SELECT COUNT(*) AS n FROM notify_log WHERE at>=? AND at<? AND status='sent' AND channel='email'").bind(yStart, tStart).first()).n;
  if (sent) yest.push(["رسائل بريد أُرسلت إلى العملاء", String(sent)]);
  for (const x of (await D.prepare("SELECT no, payments, currency FROM invoices WHERE updated_at>=?").bind(yStart).all()).results) { let ps = []; try { ps = JSON.parse(x.payments || "[]"); } catch {}
    for (const p of ps) if (p.date === yd) yest.push(["دفعة وصلت: " + x.no, fmt(p.amount, x.currency)]); }
  const done = (await D.prepare("SELECT COUNT(*) AS n FROM tasks WHERE completed_at>=? AND completed_at<?").bind(yStart, tStart).first()).n;
  if (done) yest.push(["مهام اكتملت", String(done)]);
  return { td, wait, today, yest };
}
export function digestMail(G){
  const iso = s => String(s).replace(/(INV-\d{4}-\d{4}|T-[A-Z0-9]{4,})/g, '<span style="direction:ltr;unicode-bidi:isolate">$1</span>');
  const sec = (t, rows, col) => rows.length ? `<div style="margin:22px 0 4px;font-size:12px;color:#6F7FA0">${t}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${rows.map(r =>
    `<tr><td style="padding:10px 0;border-bottom:1px solid #1B2556;font-size:14px;color:#DCE3F0;text-align:right"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${col};margin-left:8px"></span>${iso(h(r[0]))}</td><td style="padding:10px 0;border-bottom:1px solid #1B2556;font-size:12.5px;color:#9FB0CC;text-align:left;white-space:nowrap">${h(r[1] || "")}</td></tr>`).join("")}</table>` : "";
  const tile = (v, k, col) => `<td width="33%" style="padding:12px 10px;background:#070C2A;border:1px solid #1B2556;border-radius:14px;text-align:right;vertical-align:top"><div style="font-size:26px;font-weight:300;color:${col};direction:ltr;text-align:right">${v}</div><div style="font-size:12px;color:#9FB0CC">${k}</div></td>`;
  // Arabic counting: one / two / three to ten / eleven and more
  const cnt = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n <= 10 ? n + " " + few : n + " " + many;
  const lead = G.wait.length || G.today.length ? `${G.wait.length ? cnt(G.wait.length, "أمر واحد ينتظر", "أمران ينتظران", "أمور تنتظر", "أمراً ينتظر") + " قرارك" : "لا شيء ينتظر قرارك"}، و${G.today.length ? cnt(G.today.length, "موعد واحد", "موعدان", "مواعيد", "موعداً") + " اليوم" : "لا مواعيد اليوم"}.` : "يوم هادئ: لا قرارات تنتظرك ولا مواعيد اليوم.";
  const body = `<p style="margin:0 0 16px">${lead}</p><table role="presentation" width="100%" cellpadding="0" cellspacing="8" style="border-collapse:separate;margin:0 -8px"><tr>${tile(G.wait.length, "بانتظار قرارك", "#F7C76A")}${tile(G.today.length, "مواعيد اليوم", "#3FE0E8")}${tile(G.yest.length, "من أمس", "#6EE7B0")}</tr></table>` +
    sec("بانتظار قرارك", G.wait, "#F7C76A") + sec("اليوم", G.today, "#3FE0E8") + sec("أمس", G.yest, "#6EE7B0");
  const text = ["صباح الخير، هذا يومك", "", ...(G.wait.length ? ["بانتظار قرارك · " + G.wait.length, ...G.wait.map(r => r[0] + (r[1] ? " · " + r[1] : "")), ""] : []),
    ...(G.today.length ? ["اليوم", ...G.today.map(r => r[0] + (r[1] ? " · " + r[1] : "")), ""] : []), ...(G.yest.length ? ["أمس", G.yest.map(r => r[0] + " " + r[1]).join(" · "), ""] : []), SITE + "/admin/"].join("\n");
  return { subject: "صباح الخير · ملخص " + new Date(G.td + "T12:00:00Z").toLocaleDateString("ar-u-nu-latn", { weekday: "long", day: "numeric", month: "long" }), html: mail("ar", "صباح الخير، هذا يومك", body, "افتح صفحة اليوم", SITE + "/admin/", "", { label: "DAILY DIGEST" }), text };
}
export async function runDigest(env, D, force){
  const R = await rulesOf(env), C = R.digest, g = gulf(), td = g.toISOString().slice(0, 10);
  if (!force) { if (!C.on || g.toISOString().slice(11, 16) < C.time || (C.fri && g.getUTCDay() === 5)) return { wait: true };
    if (await D.prepare("SELECT 1 FROM meta WHERE k=?").bind("digest:" + td).first()) return { done: true };
    await D.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO NOTHING").bind("digest:" + td, now()).run(); }
  const G = await digestData(env, D);
  if (!force && C.skipEmpty && !G.wait.length && !G.today.length && !G.yest.length) return { empty: true };
  const m = digestMail(G), s = await siteSettings(env), to = env.NOTIFY_EMAIL || s.email;
  if (C.tg) await telegram(env, m.text).catch(() => {});
  if (C.email && to) await sendMail(env, to, m.subject, m.html).catch(() => {});
  return { sent: true, tg: C.tg, email: C.email && !!to };
}
// the sweep: reports that are due today (Gulf time), inside the quiet hours, at most hourly
async function runClientReports(env, D){
  const Q = (await rulesOf(env)).quiet, g = gulf(), hr = g.getUTCHours(), td = g.toISOString().slice(0, 10);
  if (hr < Q.from || hr >= Q.to) return;
  const last = await D.prepare("SELECT v FROM meta WHERE k='crsweep'").first(); if (last && Date.now() - +last.v < 3600e3) return;
  await D.prepare("INSERT INTO meta (k, v) VALUES ('crsweep', ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(Date.now())).run();
  for (const row of (await D.prepare("SELECT * FROM report_cfg WHERE every>0").all()).results) { const c = rcfgOf(row, row.email), n = rNext(c);
    if (!n || n.date > td || n.from > n.to) continue;
    await D.prepare("UPDATE report_cfg SET last_to=? WHERE email=?").bind(n.to, row.email).run();   // claimed first: never twice
    const r = await makeReport(env, D, row.email, n.from, n.to, c), A = await reportArgs(env, D, r), cl = await D.prepare("SELECT name FROM clients WHERE email=?").bind(row.email).first();
    if (c.mode === "ask") await D.prepare("INSERT INTO pending_sends (rule, key, recipient, kind, t, extra, title, sub, created_at) VALUES ('creport',?,?,'periodReport',?,?,?,?,?)")
      .bind(r.id, row.email, JSON.stringify(A.t), JSON.stringify(A.extra), "تقرير دوري · " + ((cl && cl.name) || row.email), rPeriod(JSON.parse(r.data), false), now()).run();
    else await tellClient(env, A.t, "periodReport", A.extra).catch(() => {}); }
}
export async function sweepNotify(env){ try {
  const D = await db(env); if (!D) return;
  const last = await D.prepare("SELECT v FROM meta WHERE k='nsweep'").first(); if (last && Date.now() - +last.v < 300000) return;
  await D.prepare("INSERT INTO meta (k, v) VALUES ('nsweep', ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(Date.now())).run();
  const rows = (await D.prepare("SELECT * FROM notify_log WHERE status='retry' AND next_try_at<=? ORDER BY id LIMIT 10").bind(now()).all()).results;
  for (const r of rows) await retryRow(env, D, r);
  // sends the admin scheduled for later (claimed first, so two sweeps never send twice)
  await dropStale(D);
  const sch = (await D.prepare("SELECT * FROM scheduled_sends WHERE sent_at IS NULL AND cancelled_at IS NULL AND at<=? ORDER BY at LIMIT 10").bind(now()).all()).results;
  for (const r of sch) { const c = await D.prepare("UPDATE scheduled_sends SET sent_at=? WHERE id=? AND sent_at IS NULL").bind(now(), r.id).run();
    if (c.meta && c.meta.changes) await sendScheduled(env, D, r).catch(() => {}); }
  // the automatic messages (Notifications → rules): at most hourly, inside the quiet hours; then the studio's morning digest
  await runRules(env, D);
  await runDigest(env, D);
  await runClientReports(env, D);
  // recurring tasks whose date has come
  const rec = (await D.prepare("SELECT * FROM recurring WHERE active=1 AND next_run<=? LIMIT 10").bind(today()).all()).results;
  for (const r of rec) await runRecurring({}, env, D, r, r.next_run);
  // monthly reports switched to automatic: during the first days of the month, once per project
  if (new Date().getUTCDate() <= 5 && (await rulesOf(env)).rules.report.mode !== "off") { const pm = prevMonth();
    const auto = (await D.prepare("SELECT p.* FROM projects p WHERE p.auto_report=1 AND p.status='active' AND NOT EXISTS (SELECT 1 FROM meta m WHERE m.k='rep:'||p.id||':'||?) AND NOT EXISTS (SELECT 1 FROM report_cfg r WHERE r.email=p.client_email AND r.every>0) LIMIT 5").bind(pm).all()).results;
    for (const p of auto) await sendReport({}, env, D, p, pm); }
} catch {} }
