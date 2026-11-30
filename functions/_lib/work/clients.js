// The studio's client records: the list, the overview with each client's numbers, and removing a client's or a
// project's data. (Part of /api/work: see core.js for the order of the parts.)
import { randHex, SITE, kvEach, unlinkTeam } from "../shared.js";
import { OPEN, now, today, clip, studioNames, monthOf } from "./core.js";
import { amt, usageOf, unbilledOf } from "./agreement.js";
import { money, parseI } from "./billing.js";
// ---- clean-up (19 Nov): a client or a project leaves with everything that hangs on it. Counts first; the rows go to R2 as a JSON
// backup (backups/purge/…) before anything is deleted; the client's uploads in R2 go too. Invoices of a deleted project stay (money), unlinked. ----
export async function purgeCounts(env, D, email){
  const n = async (sql, ...a) => ((await D.prepare(sql).bind(...a).first()) || {}).n || 0;
  const out = { projects: await n("SELECT COUNT(*) AS n FROM projects WHERE client_email=?", email), tasks: await n("SELECT COUNT(*) AS n FROM tasks WHERE client_email=?", email),
    deliverables: await n("SELECT COUNT(*) AS n FROM deliverables WHERE client_email=?", email), invoices: await n("SELECT COUNT(*) AS n FROM invoices WHERE client_email=?", email),
    paid: await n("SELECT COUNT(*) AS n FROM invoices WHERE client_email=? AND paid>0", email), files: await n("SELECT COUNT(*) AS n FROM files WHERE client_email=?", email) + await n("SELECT COUNT(*) AS n FROM brand_assets WHERE email=?", email),
    notifications: await n("SELECT COUNT(*) AS n FROM notifications WHERE recipient=?", email), orders: 0, tickets: 0, account: !!(await env.EB.get("user:" + email)) };
  await kvEach(env, "order:", async (k, o) => { if (String(o.email || "").toLowerCase() === email) out.orders++; });
  await kvEach(env, "sup:", async (k, s) => { if (String(s.email || "").toLowerCase() === email) out.tickets++; });
  return out;
}
export async function purgeProject(env, D, id){
  const tasks = (await D.prepare("SELECT id, ref FROM tasks WHERE project_id=?").bind(id).all()).results, files = (await D.prepare("SELECT url FROM files WHERE project_id=?").bind(id).all()).results;
  if (env.R2) for (const f of files) if (String(f.url).startsWith(SITE + "/api/up/")) await env.R2.delete(f.url.slice(SITE.length + 8)).catch(() => {});
  await D.batch([D.prepare("DELETE FROM deliverables WHERE project_id=?").bind(id), D.prepare("DELETE FROM comments WHERE project_id=?").bind(id), D.prepare("DELETE FROM files WHERE project_id=?").bind(id),
    D.prepare("DELETE FROM tasks WHERE project_id=?").bind(id), D.prepare("DELETE FROM recurring WHERE project_id=?").bind(id), D.prepare("DELETE FROM project_members WHERE project_id=?").bind(id),
    D.prepare("UPDATE invoices SET project_id=NULL WHERE project_id=?").bind(id), D.prepare("DELETE FROM projects WHERE id=?").bind(id)]);
  await unlinkTeam(env, new Set(tasks.map(t => t.ref)));
  return tasks.length;
}

export async function clientsList(env){ const out = [], N = await studioNames(env); let cursor;
  do { const r = await env.EB.list({ prefix: "user:", cursor }); for (const k of r.keys) { const v = await env.EB.get(k.name); if (!v) continue; const u = JSON.parse(v); if (u.role === "client") out.push({ email: u.email, name: N[u.email] || u.name, lang: u.lang || "ar" }); } cursor = r.list_complete ? null : r.cursor; } while (cursor);
  return out; }
// ==== client records (phase 9) ====
export const CSTATUS = ["active","paused","archived"];
export const isEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || "");
// every client's package, with this month's use and carried units (the Today page warns when one runs past it)
export async function agreementsAll(D){ const o = {}, m = monthOf(now());
  for (const r of (await D.prepare("SELECT email, terms, carry FROM clients WHERE terms IS NOT NULL").all()).results) { try { const t = JSON.parse(r.terms), c = r.carry ? JSON.parse(r.carry) : {};
    const k = /^\d{4}-\d{2}-\d{2}$/.test(t.start || "") ? t.start : m; t._used = (await usageOf(D, r.email, k)).used; t._carry = c[k] || {};
    // what no invoice covers yet, roughly: past package months (the running month is not «late» yet), approved extras, finished work outside the package
    const ub = await unbilledOf(D, r.email);
    t._owed = { months: 0, amount: amt(ub.extras.reduce((a, e) => a + e.items.reduce((b, x) => b + x.amount, 0), 0) + ub.units.reduce((a, u) => a + u.price, 0)), others: ub.others.length, credit: ub.credit };
    o[r.email] = t; } catch {} }
  return o; }
export async function clientRow(D, email){ return D.prepare("SELECT * FROM clients WHERE email=?").bind(String(email || "").toLowerCase()).first(); }
export async function ensureClients(D, list){   // a stable id for every client the studio works with (never overwrites what the studio wrote)
  const st = list.filter(x => x && isEmail(x.email)).map(x => D.prepare("INSERT OR IGNORE INTO clients (id, email, name, created_at, updated_at) VALUES (?,?,?,?,?)").bind("c_" + randHex(6), x.email.toLowerCase(), clip(x.name, 120), now(), now()));
  for (let i = 0; i < st.length; i += 50) await D.batch(st.slice(i, i + 50));
}
async function allUsers(env){ const out = [], N = await studioNames(env); let cursor;
  do { const r = await env.EB.list({ prefix: "user:", cursor });
    for (const k of r.keys) { const v = await env.EB.get(k.name); if (!v) continue; const u = JSON.parse(v);
      out.push({ email: u.email, name: (u.role === "client" && N[u.email]) || u.name, role: u.role === "client" ? "client" : "customer", lang: u.lang || "ar", created: u.createdAt || null, lastLogin: u.lastLogin || null, orders: (u.orders || []).length, clientSince: u.clientSince || null, pic: u.pic || null }); }
    cursor = r.list_complete ? null : r.cursor; } while (cursor && out.length < 3000);
  return out; }
export async function clientsOverview(env, D){
  const users = await allUsers(env), td = today();
  await ensureClients(D, users.filter(u => u.role === "client").concat((await D.prepare("SELECT DISTINCT client_email AS email FROM projects").all()).results));
  const by = {}, row = e => (by[e] ||= { projects: 0, active_projects: 0, late_projects: 0, open_tasks: 0, new_tasks: 0, late_tasks: 0, done_tasks: 0, due_invoices: 0, overdue_invoices: 0, due: {}, paid: {}, last_activity: null, files: 0 });
  for (const r of (await D.prepare("SELECT client_email AS e, COUNT(*) AS n, SUM(status='active') AS a, SUM(status='active' AND end_date IS NOT NULL AND end_date<?) AS l FROM projects GROUP BY client_email").bind(td).all()).results) Object.assign(row(r.e), { projects: r.n, active_projects: r.a || 0, late_projects: r.l || 0 });
  for (const r of (await D.prepare(`SELECT client_email AS e, SUM(status IN (${OPEN.map(x => `'${x}'`).join(",")})) AS o, SUM(status='new') AS nw, SUM(status IN ('new','review','info','accepted','progress','revision') AND confirmed_date IS NOT NULL AND confirmed_date<?) AS l,
      SUM(status='completed') AS c, MAX(updated_at) AS u FROM tasks GROUP BY client_email`).bind(td).all()).results) { const x = row(r.e); x.open_tasks = r.o || 0; x.new_tasks = r.nw || 0; x.late_tasks = r.l || 0; x.done_tasks = r.c || 0; x.last_activity = r.u; }
  for (const i of (await D.prepare("SELECT * FROM invoices WHERE sent_at IS NOT NULL").all()).results.map(v => parseI(v))) { const x = row(i.client_email);
    if (["pending","partial","overdue"].includes(i.state)) { x.due_invoices++; x.due[i.currency] = money((x.due[i.currency] || 0) + i.balance); } if (i.state === "overdue") x.overdue_invoices++;
    if (i.status !== "cancelled") x.paid[i.currency] = money((x.paid[i.currency] || 0) + i.paid - (i.refunded || 0)); }
  for (const r of (await D.prepare("SELECT client_email AS e, MAX(at) AS a FROM activity WHERE client_email IS NOT NULL GROUP BY client_email").all()).results) { const x = row(r.e); if (!x.last_activity || r.a > x.last_activity) x.last_activity = r.a; }
  for (const r of (await D.prepare("SELECT client_email AS e, COUNT(*) AS n FROM files WHERE deleted_at IS NULL GROUP BY client_email").all()).results) row(r.e).files = r.n;
  const rows = (await D.prepare("SELECT id, email, name, company, phone, logo_url, status, created_at, updated_at, archived_at FROM clients").all()).results, U = {};
  users.forEach(u => U[u.email] = u);
  const emails = new Set(users.map(u => u.email).concat(rows.map(r => r.email)));
  const R = {}; rows.forEach(r => R[r.email] = r);
  return [...emails].map(e => { const r = R[e] || {}, u = U[e] || null, st = by[e] || row(e);
    return { id: r.id || null, email: e, name: r.name || (u && u.name) || "", company: r.company || "", phone: r.phone || "", logo_url: r.logo_url || (u && u.pic) || null, status: r.status || "active", archived_at: r.archived_at || null,
      added: r.created_at || (u && u.created), account: u ? { role: u.role, lang: u.lang, created: u.created, lastLogin: u.lastLogin, orders: u.orders, clientSince: u.clientSince } : null, ...st,
      last_activity: [st.last_activity, u && u.lastLogin].filter(Boolean).sort().pop() || r.updated_at || null }; });
}
