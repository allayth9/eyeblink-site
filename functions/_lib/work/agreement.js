// The client's agreement: a monthly package or a price per unit, its extras, what was used in a period, credit paid
// ahead, and what no invoice covers yet. (Part of /api/work: see core.js for the order of the parts.)
import { randHex } from "../shared.js";
import { now, clip, parse, monthOf, rMonth } from "./core.js";
// units carried into a month (set by hand by the studio): { "YYYY-MM": { unitId: n } }; the package for that month is inc + carried
export const carryOf = (p, month) => (p.carry && p.carry[month]) || {};
export const monthBefore = m => { const d = new Date(m + "-15T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); };
// ---- the project's agreement (19 Nov): a monthly package (units included, each with a price for one more) or a price per unit,
// and the extras the studio may add to a task (a flat amount, a share of the unit's price, or by length) — the client approves an extra before the work
const TMODES = ["package", "unit"], XKINDS = ["flat", "pct", "dur"];
export const amt = v => Math.max(0, Math.round((+v || 0) * 100) / 100);
export function cleanTerms(t){ if (!t || !TMODES.includes(t.mode)) return null;
  // ids stay stable across edits (tasks keep their unit); a new or repeated id takes the next free number
  const seen = new Set(), id = (v, p) => { let k = /^[a-z0-9]{1,10}$/.test(String(v || "")) && !seen.has(String(v)) ? String(v) : ""; for (let n = 1; !k; n++) if (!seen.has(p + n) && !(t.units || []).concat(t.extras || []).some(x => x && x.id === p + n)) k = p + n; seen.add(k); return k; };
  const units = (Array.isArray(t.units) ? t.units : []).slice(0, 12).map(u => ({ id: id(u.id, "u"), name: clip(u.name, 40), inc: Math.max(0, Math.min(999, Math.round(+u.inc || 0))), price: amt(u.price) })).filter(u => u.name);
  const extras = (Array.isArray(t.extras) ? t.extras : []).slice(0, 12).map(x => ({ id: id(x.id, "x"), name: clip(x.name, 60), kind: XKINDS.includes(x.kind) ? x.kind : "flat", amount: amt(x.amount),
    ...(x.kind === "dur" ? { max: Math.max(1, Math.min(3600, Math.round(+x.max || 50))), step: Math.max(1, Math.min(3600, Math.round(+x.step || 30))) } : {}) })).filter(x => x.name && x.amount > 0);
  if (!units.length) return null;
  return JSON.stringify({ mode: t.mode, price: t.mode === "package" ? amt(t.price) : 0, cur: clip(t.cur, 8) || "$", start: /^\d{4}-\d{2}(-\d{2})?$/.test(t.start || "") ? t.start : null, units, extras });
}
// what one extra costs on a task of this unit; sec: the piece's length (for «by length»)
export function extraCost(x, unit, sec){
  if (x.kind === "flat") return { amount: x.amount, detail: "" };
  if (x.kind === "pct") return { amount: unit && unit.price ? amt(unit.price * x.amount / 100) : 0, detail: x.amount + "%" };
  const over = Math.max(0, (+sec || 0) - x.max), steps = Math.ceil(over / x.step);
  return { amount: amt(steps * x.amount), detail: steps ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} · +${steps * x.step}s` : "" };
}
// a kind the package names with none included is outside it (single posters beside a package of carousels): the client picks it by
// name, its tasks carry no unit so no balance counts them, and the studio values them in the invoice like any one-off work
export const outside = (terms, u) => terms.mode === "package" && !u.inc;
export const unitOf = (terms, name) => { const n = String(name || "").trim().toLowerCase(); return terms && n ? (terms.units.find(u => u.name.toLowerCase() === n && !outside(terms, u)) || null) : null; };
// the client's agreement (clients.terms / clients.carry); projects with in_pkg=1 draw from it
export async function agreementOf(D, email){ const r = await D.prepare("SELECT terms, carry FROM clients WHERE email=?").bind(String(email || "").toLowerCase()).first(); if (!r || !r.terms) return null;
  let terms, carry; try { terms = JSON.parse(r.terms); } catch { return null; } try { carry = r.carry ? JSON.parse(r.carry) : {}; } catch { carry = {}; } return { terms, carry }; }
const PKG = "(SELECT id FROM projects WHERE client_email=?1 AND in_pkg=1)";
// each client's «one-off work»: one standing project for the work that belongs to no project (a single episode, a logo…);
// made the first time it is chosen; in the package, but only tasks given a unit draw from it
export const SINGLE = "__single";
export async function singlesOf(D, email){
  const e = String(email || "").toLowerCase(), have = await D.prepare("SELECT * FROM projects WHERE client_email=? AND single=1").bind(e).first(); if (have) return have;
  const id = "p_" + randHex(6), at = now();
  await D.prepare("INSERT INTO projects (id, client_email, name, description, type, status, services, start_date, end_date, quota, drive_url, auto_report, created_at, updated_at, in_pkg, single) VALUES (?,?,?,?,'custom','active','[]',NULL,NULL,NULL,NULL,0,?,?,1,1)")
    .bind(id, e, "أعمال منفردة", "", at, at).run();
  return D.prepare("SELECT * FROM projects WHERE id=?").bind(id).first();
}
// the package's running period: from the day the current package started (a package can take three weeks or two months), else the calendar month
export const cycleOf = a => a && /^\d{4}-\d{2}-\d{2}$/.test(a.terms.start || "") ? a.terms.start : monthOf(now());
export const cycleLabel = (k, en) => k.length === 10 ? (en ? "since " : "منذ ") + new Date(k + "T12:00:00Z").toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { day: "numeric", month: "long" }) : rMonth(k, en);
// units used in a period (a month «YYYY-MM», or since a day «YYYY-MM-DD») across the client's projects in the package: in total, and by project
export async function usageOf(D, email, month){ const used = {}, by = {};
  for (const r of (await D.prepare(`SELECT unit, project_id, COUNT(*) AS n FROM tasks WHERE project_id IN ${PKG} AND unit IS NOT NULL AND (CASE WHEN length(?2)=10 THEN substr(created_at,1,10)>=?2 ELSE substr(created_at,1,7)=?2 END) AND status NOT IN ('cancelled','rejected') GROUP BY unit, project_id`).bind(email, month).all()).results) {
    used[r.unit] = (used[r.unit] || 0) + r.n; (by[r.unit] ||= {})[r.project_id] = r.n; }
  return { used, by }; }
// a project as the client reads it: never the raw agreement
export async function forClientP(D, p, en){ if (!p) return p; delete p.terms; delete p.carry; if (p.single) p.name = en ? "One-off work" : "أعمال منفردة"; return p; }
// the client's view of their package: what is included, what was used (and by which project), what one more costs; never the package price or per-unit prices
export async function clientAgreement(D, email){ const a = await agreementOf(D, email); if (!a) return null; const t = a.terms, m = cycleOf(a), u = await usageOf(D, email, m);
  return { mode: t.mode, cur: t.cur, used: u.used, by: u.by, carried: carryOf(a, m), units: t.units.map(x => ({ id: x.id, name: x.name, ...(t.mode === "package" ? { inc: x.inc, price: x.price || undefined } : {}) })) }; }
export async function creditOf(D, email){ return amt((await D.prepare("SELECT SUM(amount) AS s FROM credits WHERE email=?").bind(email).first()).s || 0); }
// everything a client owes that no invoice covers yet: the package's months, extras they approved, work outside the package, units at a price;
// what is still in progress (shown, not billed); and their prepaid credit
export async function unbilledOf(D, email){
  const a = await agreementOf(D, email), t = a && a.terms, cur = (t && t.cur) || "$";
  const rows = (await D.prepare(`SELECT k.id, k.ref, k.title, k.type, k.unit, k.status, k.created_at, k.completed_at, k.extras, k.invoice_id, k.project_id, p.name AS pname, p.in_pkg, p.single
      FROM tasks k JOIN projects p ON p.id=k.project_id WHERE p.client_email=? AND k.status NOT IN ('cancelled','rejected') ORDER BY k.created_at`).bind(email).all()).results.map(parse);
  const pn = r => r.single ? "أعمال منفردة" : r.pname, inPkg = r => t && r.in_pkg !== 0 && r.unit && t.units.some(u => u.id === r.unit), out = { cur, pkg: !!(t && t.mode === "package"), months: [], pkgTasks: [], extras: [], others: [], units: [], open: [], credit: await creditOf(D, email) };
  // a package is paid toward as the work goes (one can take three weeks or two months): no calendar months here, just its price
  if (t && t.mode === "package") { out.price = t.price; out.pkgUnits = t.units.map(u => ({ id: u.id, name: u.name, inc: +u.inc || 0 })).filter(u => u.inc > 0); }
  // work an earlier invoice already lists in its annex, even one made before tasks were linked to invoices
  const covered = new Map(); for (const x of (await D.prepare("SELECT annex FROM invoices WHERE client_email=? AND status!='cancelled' AND annex IS NOT NULL").bind(email).all()).results) {
    try { for (const g of JSON.parse(x.annex)) for (const i of g.items) { const k = (typeof i === "string" ? i : i.t) + "|" + (g.k || ""); covered.set(k, (covered.get(k) || 0) + 1); } } catch {} }
  // each mention covers one work (oldest first); a work moved out of one-off works keeps its old heading there
  const listed = r => { for (const k of [r.title + "|" + pn(r), r.title + "|أعمال منفردة"]) if (covered.get(k) > 0) { covered.set(k, covered.get(k) - 1); return true; } return false; };
  for (const r of rows) { if (r.invoice_id) { listed(r); continue; } if (listed(r)) continue;   // a linked work uses up its own mention
    if (t && t.mode === "package" && inPkg(r)) out.pkgTasks.push({ id: r.id, title: r.title, pname: pn(r), date: String(r.completed_at || r.created_at || "").slice(0, 10), done: r.status === "completed" });
    if (r.extras && r.extras.state === "accepted") out.extras.push({ id: r.id, title: r.title, pname: pn(r), pid: r.project_id, items: r.extras.items.map(e => ({ name: e.name, detail: e.detail || "", amount: e.amount })) });
    if (r.status !== "completed") { out.open.push({ title: r.title, pname: pn(r), status: r.status, pkg: !!inPkg(r) }); continue; }
    if (t && t.mode === "unit" && inPkg(r)) { const u = t.units.find(x => x.id === r.unit); out.units.push({ id: r.id, title: r.title, pname: pn(r), unit: u.name, price: u.price, pid: r.project_id }); }
    else if (!inPkg(r)) out.others.push({ id: r.id, title: r.title, type: r.type || "", pname: pn(r), pid: r.project_id, date: String(r.completed_at || "").slice(0, 10) }); }
  return out;
}
// the month's invoice lines for one client: the package (or the units done), units past the package, and the extras the client approved (under their project)
export async function monthLines(D, email, month){
  const a = await agreementOf(D, email); if (!a) return []; const t = a.terms;
  const tasks = (await D.prepare(`SELECT ref, title, unit, status, created_at, completed_at, extras, project_id FROM tasks WHERE project_id IN ${PKG} AND status NOT IN ('cancelled','rejected')`).bind(email).all()).results.map(parse);
  const inM = d => String(d || "").slice(0, 7) === month, out = [], MN = new Date(month + "-15T12:00:00Z").toLocaleDateString("ar-u-nu-latn", { month: "long", year: "numeric" });
  if (t.mode === "package") {
    out.push({ desc: "الباقة الشهرية · " + MN, qty: 1, unit: t.price, project: "" });
    const used = {}; tasks.filter(x => x.unit && inM(x.created_at)).forEach(x => used[x.unit] = (used[x.unit] || 0) + 1);
    const cy = carryOf(a, month);
    for (const u of t.units) { const have = u.inc + (+cy[u.id] || 0), more = (used[u.id] || 0) - have; if (more > 0 && u.price) out.push({ desc: u.name + " إضافي (" + used[u.id] + " من " + have + ")", qty: more, unit: u.price, project: "" }); }
  } else {
    for (const u of t.units) { const n = tasks.filter(x => x.unit === u.id && x.status === "completed" && inM(x.completed_at)).length; if (n && u.price) out.push({ desc: u.name + " · " + MN, qty: n, unit: u.price, project: "" }); }
  }
  for (const x of tasks) if (x.extras && x.extras.state === "accepted" && inM(x.completed_at || x.created_at))
    for (const e of x.extras.items || []) out.push({ desc: x.title + " · " + e.name + (e.detail ? " (" + e.detail + ")" : ""), qty: 1, unit: e.amount, project: x.project_id });
  return out;
}
