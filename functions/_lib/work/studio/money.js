// What the studio does about money: invoices and their payments, an older invoice read from its PDF, credit paid
// ahead, the client's agreement and the units carried from one month to the next. One function per action; the table
// at the end names each the way the panel sends it (studio/actions.js gathers the tables).
import { json, randHex, newInvoice, later, kvEach } from "../../shared.js";
import { table } from "../../db.js";
import { now, today, isDate, clip, act, userOf, monthOf, newRef } from "../core.js";
import { carryOf, monthBefore, amt, cleanTerms, agreementOf, usageOf, creditOf, unbilledOf, monthLines, SINGLE, singlesOf } from "../agreement.js";
import { releaseInvoice, money, cleanItems, extraOf, extraIds, NOT_BEGUN, coverOf, readInvoicePdf, invoiceOf } from "../billing.js";
import { invoiceMail } from "../notify.js";
import { isEmail, clientRow, ensureClients } from "../clients.js";
import { invoiceFor, stageTaken } from "./digital.js";
// an item a payment covers beside the package units becomes real work (7 Dec, Laith: «it is added as a task», so the reports count it):
// one task per unit, in the project it was given, else the project its name carries («شعار برنامج ركيزة» → «برنامج ركيزة»), else the
// client's only package project, else their one-off work; linked to the invoice (never billed again) in the state chosen for the item.
// The client is not told: the invoice is the message. Items already on a task keep it.
const XTO = { todo: "review", wip: "progress", done: "completed" };
async function extraTasks(D, x, list, at, studio){
  const P = (await D.prepare("SELECT id, name, single, in_pkg, status FROM projects WHERE client_email=?").bind(x.client_email).all()).results, real = P.filter(p => !p.single);
  const core = n => String(n || "").replace(/^(برنامج|مشروع|مسلسل)\s+/, "").trim();
  const where = e => { if (e.project === SINGLE) return null; const own = real.find(p => p.id === e.project); if (own) return own;
    const named = real.filter(p => core(p.name).length > 1 && String(e.name).includes(core(p.name))).sort((a, b) => b.name.length - a.name.length)[0]; if (named) return named;
    const pk = real.filter(p => p.in_pkg !== 0 && p.status !== "archived"); return pk.length === 1 ? pk[0] : null; };
  for (const e of list || []) { const asked = e.project; delete e.project; if (extraIds(e).length) { if (!e.tasks) delete e.auto; continue; }
    const p = where({ ...e, project: asked }) || await singlesOf(D, x.client_email), to = XTO[e.st] || "review", ids = [];
    for (let i = 0; i < e.n; i++) { const id = "t_" + randHex(8), ref = await newRef(D), title = e.n > 1 ? e.name + " " + (i + 1) : e.name;
      await D.prepare("INSERT INTO tasks (id, ref, project_id, client_email, title, type, description, priority, confirmed_date, status, assignee, created_by, created_at, updated_at, completed_at, unit, invoice_id) VALUES (?,?,?,?,?,'','','normal',NULL,?,NULL,'studio',?,?,?,NULL,?)")
        .bind(id, ref, p.id, x.client_email, title, to, at, at, to === "completed" ? at : null, x.id).run();
      await act(D, { ...studio, client_email: x.client_email, project_id: p.id, task_id: id, kind: "task_created", data: { ref, title, by_studio: true, invoice: x.no } });
      ids.push(id); }
    await D.prepare("UPDATE projects SET updated_at=? WHERE id=?").bind(at, p.id).run();
    e.tasks = ids; e.auto = 1; }
  return list; }
// the item's state chosen on the invoice card moves its tasks with it (each one that is not already there); quietly, like the item it was
async function extraMove(D, x, e, at, studio){
  for (const tid of extraIds(e)) { const t = await D.prepare("SELECT id, status, project_id FROM tasks WHERE id=? AND client_email=?").bind(tid, x.client_email).first();
    if (!t || t.status === "cancelled" || t.status === "rejected") continue;
    const was = t.status === "completed" ? "done" : NOT_BEGUN.includes(t.status) ? "todo" : "wip"; if (was === e.st) continue;
    const to = XTO[e.st];
    await D.prepare("UPDATE tasks SET status=?, updated_at=?, completed_at=? WHERE id=?").bind(to, at, to === "completed" ? at : null, t.id).run();
    await act(D, { ...studio, client_email: x.client_email, project_id: t.project_id, task_id: t.id, kind: "status", data: { from: t.status, to, invoice: x.no } }); } }
async function invoice({ ctx, d, env, D, at, studio }) {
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
    if (x.dstage_id && email === x.client_email && cur !== x.currency) return json({ ok: false, error: "dcur" }, 409);   // an installment is in its project's currency
    const no2 = clip(String(d.no || "").trim(), 40);   // a corrected number (one no other invoice carries)
    if (no2 && no2 !== x.no) { if (await D.prepare("SELECT 1 FROM invoices WHERE no=? AND id<>?").bind(no2, x.id).first()) return json({ ok: false, error: "no taken" }, 409);
      await D.batch([D.prepare("UPDATE invoices SET no=? WHERE id=?").bind(no2, x.id), D.prepare("UPDATE credits SET note=? WHERE invoice_id=?").bind(no2, x.id)]); }
    const st = x.paid > 0 ? (x.paid + 0.009 >= total ? "paid" : "partial") : "pending";
    await D.prepare("UPDATE invoices SET client_email=?, project_id=?, title=?, period=?, items=?, currency=?, discount=?, total=?, status=?, issue_date=?, due_date=?, note=?, reminded_at=CASE WHEN due_date IS ? THEN reminded_at ELSE NULL END, updated_at=?, dproject_id=CASE WHEN client_email=? THEN dproject_id END, dstage_id=CASE WHEN client_email=? THEN dstage_id END WHERE id=?")   // another client's: the digital project stays with the first
      .bind(email, pid, title, period, JSON.stringify(items), cur, disc, total, st, issue, due, note, due, at, email, email, x.id).run();
    await D.prepare("UPDATE invoices SET scope=? WHERE id=?").bind(JSON.stringify(scope), x.id).run();
    await act(D, { ...studio, client_email: email, project_id: pid, kind: "invoice_updated", data: { no: x.no, total, cur } });
    if (d.send) { await D.prepare("UPDATE invoices SET sent_at=? WHERE id=?").bind(at, x.id).run(); later(ctx, invoiceMail(env, await invoiceOf(D, x.id), "invoice", ctx)); }
    return json({ ok: true, id: x.id, no: x.no });
  }
  const imp = d.imported && typeof d.imported === "object" && /^imp:[a-f0-9]{16}$/.test(d.imported.key || "") ? { key: d.imported.key, no: clip(String(d.imported.no || "").trim(), 40) } : null;
  if (imp && !imp.no) return json({ ok: false, error: "no" }, 400);
  if (imp && (await D.prepare("SELECT 1 FROM invoices WHERE no=?").bind(imp.no).first())) return json({ ok: false, error: "no taken" }, 409);
  if (imp) d.send = false;
  const dig = await invoiceFor(D, email, d.dproject, d.dstage, cur); if (dig.bad) return dig.bad;   // an installment of a digital project, extra work on one, or content
  const n = imp ? { no: imp.no } : await newInvoice(env, "bill", total), id = "i_" + randHex(6);
  await D.prepare("INSERT INTO invoices (id, no, client_email, project_id, title, period, items, currency, discount, total, paid, refunded, status, issue_date, due_date, note, payments, sent_at, created_at, updated_at, dproject_id, dstage_id) VALUES (?,?,?,?,?,?,?,?,?,?,0,0,'pending',?,?,?,'[]',?,?,?,?,?)")
    .bind(id, n.no, email, pid, title, period, JSON.stringify(items), cur, disc, total, issue, due, note, d.send ? at : null, at, at, dig.p, dig.s).run();
  await D.prepare("UPDATE invoices SET scope=? WHERE id=?").bind(JSON.stringify(scope), id).run();
  if (imp) await D.prepare("UPDATE invoices SET source=?, sent_at=? WHERE id=?").bind(JSON.stringify({ pdf: imp.key }), issue + "T12:00:00.000Z", id).run();   // already sent, back then
  // built from the work: the tasks and package months it covers can never be billed again; the annex lists the work inside the package
  // (never for a digital invoice: a site or an app takes nothing from the content package)
  const L = !dig.p && d.links && typeof d.links === "object" ? d.links : {}, tids = (Array.isArray(L.tasks) ? L.tasks : []).map(x => clip(x, 40)).slice(0, 400), months = (Array.isArray(L.months) ? L.months : []).filter(m => /^\d{4}-\d{2}$/.test(m)).slice(0, 60);
  for (const tid of tids) await D.prepare("UPDATE tasks SET invoice_id=? WHERE id=? AND client_email=? AND invoice_id IS NULL").bind(id, tid, email).run();
  for (const m of months) await D.prepare("INSERT OR IGNORE INTO pkg_billed (email, month, invoice_id) VALUES (?,?,?)").bind(email, m, id).run();
  const pk = (Array.isArray(L.pkg) ? L.pkg : []).slice(0, 24).map(x => ({ month: String(x && x.month || ""), amount: amt(x && x.amount), kind: x && x.kind === "over" ? "over" : "pkg" })).filter(x => /^\d{4}-\d{2}$/.test(x.month) && x.amount > 0);
  for (const x of pk) await D.prepare("INSERT INTO pkg_pay (invoice_id, email, month, amount, kind, created_at) VALUES (?,?,?,?,?,?)").bind(id, email, x.month, x.amount, x.kind, at).run();
  const annex = (!dig.p && Array.isArray(d.annex) ? d.annex : []).slice(0, 40).map(g => ({ k: clip(g.k, 80), items: (Array.isArray(g.items) ? g.items : []).slice(0, 200).map(x => x && typeof x === "object" ? { t: clip(x.t, 140), d: isDate(x.d) ? x.d : "" } : clip(x, 140)).filter(x => x && (x.t || typeof x === "string")) })).filter(g => g.items.length);
  let credit = Math.min(amt(d.credit), await creditOf(D, email), total); credit = credit > 0.009 ? amt(credit) : 0;
  await D.prepare("UPDATE invoices SET annex=?, links=? WHERE id=?").bind(annex.length ? JSON.stringify(annex) : null, JSON.stringify({ tasks: tids, months, pkg: pk, credit, cover: await coverOf(D, email, L.cover), extra: await extraTasks(D, { id, no: n.no, client_email: email }, extraOf(L.extra), at, studio) }), id).run();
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
async function invoiceStep({ ctx, d, env, D, at, studio }) {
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
  if (d.action === "invoicePayEdit") {   // a payment written down wrongly (its method, date or note): corrected quietly; the amount is changed by removing it
    const i = +d.index, p = x.payments[i]; if (!p) return json({ ok: false }, 404); if (p.credit || x.status === "refunded") return json({ ok: false, error: "state" }, 409);
    const method = clip(d.method, 80); if (!method) return json({ ok: false, error: "method" }, 400);
    const y = await save({ payments: x.payments.map((v, k) => k === i ? { ...v, method, date: isDate(d.date) ? d.date : v.date, note: clip(d.note, 300) } : v) }, "invoice_payment_edited", { from: p.method, to: method });
    return json({ ok: true, status: y.state });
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
    if (d.status === "reopen") { if (x.status !== "cancelled" && x.status !== "refunded") return json({ ok: false, error: "state" }, 409);
      if (x.dstage_id && await stageTaken(D, x.dstage_id, x.id)) return json({ ok: false, error: "stage taken" }, 409);   // its installment was invoiced again meanwhile
      const y = await save({ status: byPaid(x.paid), refunded: 0 }, "invoice_status", { to: "reopened" }); return json({ ok: true, status: y.state }); }
    return json({ ok: false }, 400);
  }
  if (d.action === "invoiceRemind") { if (!["pending","partial"].includes(x.status) || !x.sent_at) return json({ ok: false, error: "state" }, 409);
    await D.prepare("UPDATE invoices SET reminded_at=? WHERE id=?").bind(at, x.id).run();
    await act(D, { ...studio, client_email: x.client_email, project_id: x.project_id, kind: "invoice_reminded", data: { no: x.no } });
    later(ctx, invoiceMail(env, x, "invoiceDue", ctx)); return json({ ok: true, scheduled: !!(ctx.notify && ctx.notify.at) }); }
  if (d.action === "invoiceSend") { if (x.status === "cancelled") return json({ ok: false, error: "state" }, 409); const y = await save({ sent_at: x.sent_at || at }, "invoice_sent", {}); later(ctx, invoiceMail(env, y, y.status === "paid" ? "invoicePaid" : "invoice", ctx)); return json({ ok: true }); }
  if (d.action === "invoiceDelete") { if (x.sent_at || x.payments.some(p => !p.credit)) return json({ ok: false, error: "sent" }, 409);
    // a draft takes back the tasks its own items made (nobody was told of them)
    let LD = {}; try { LD = JSON.parse(x.links || "{}") || {}; } catch {}
    const made = (extraOf(LD.extra) || []).filter(e => e.auto).flatMap(e => e.tasks || []);
    await releaseInvoice(D, x.id);
    for (const t of made) await D.batch([D.prepare("DELETE FROM deliverables WHERE task_id=?").bind(t), D.prepare("DELETE FROM comments WHERE task_id=?").bind(t), D.prepare("UPDATE files SET task_id=NULL WHERE task_id=?").bind(t), D.prepare("DELETE FROM tasks WHERE id=? AND client_email=?").bind(t, x.client_email)]);
    await D.prepare("DELETE FROM invoices WHERE id=?").bind(x.id).run(); return json({ ok: true }); }
}
// the work an invoice covers, after it was made: list what is linked and what could be, add or remove links (the amount stays)
async function invoiceCover({ d, D, at, studio }) { const x = await invoiceOf(D, d.id); if (!x) return json({ ok: false }, 404); if (x.dproject_id) return json({ ok: false, error: "state" }, 409);
  const add = (Array.isArray(d.add) ? d.add : []).map(v => clip(v, 40)).slice(0, 200), rem = (Array.isArray(d.remove) ? d.remove : []).map(v => clip(v, 40)).slice(0, 200);
  for (const t of add) await D.prepare("UPDATE tasks SET invoice_id=? WHERE id=? AND client_email=? AND invoice_id IS NULL").bind(x.id, t, x.client_email).run();
  for (const t of rem) await D.prepare("UPDATE tasks SET invoice_id=NULL WHERE id=? AND invoice_id=?").bind(t, x.id).run();
  const Q = "SELECT k.id, k.title, k.status, k.completed_at, p.name AS pname, p.single FROM tasks k JOIN projects p ON p.id=k.project_id WHERE ";
  const pick = r => ({ id: r.id, title: r.title, pname: r.single ? "أعمال منفردة" : r.pname, done: r.status === "completed", date: String(r.completed_at || "").slice(0, 10) });
  let LX = {}; try { LX = (typeof x.links === "string" ? JSON.parse(x.links || "{}") : x.links) || {}; } catch {}
  const old = extraOf(LX.extra) || [], save = () => D.prepare("UPDATE invoices SET links=? WHERE id=?").bind(JSON.stringify(LX), x.id).run();
  // one item's state, from the invoice card: its tasks follow (an older item with none gets them now, in that state)
  if (d.xst && typeof d.xst === "object") { const e = old.find(v => v.id === clip(d.xst.id, 12)), st = ["todo", "wip", "done"].includes(d.xst.st) ? d.xst.st : null;
    if (!e || !st || x.status === "cancelled") return json({ ok: false }, 400);
    e.st = st; if (extraIds(e).length) await extraMove(D, x, e, at, studio); else await extraTasks(D, x, [e], at, studio);
    LX.extra = old; await save(); }
  // the whole list (an older panel): an item keeps its tasks by its id or its name; a new one gets its own
  else if (Array.isArray(d.extra)) { const E = extraOf(d.extra) || [];
    for (const e of E) { const was = old.find(v => v.id === e.id) || old.find(v => v.name === e.name); if (was && !extraIds(e).length) { if (was.tasks) e.tasks = was.tasks; else if (was.task) e.task = was.task; if (was.auto) e.auto = 1; } }
    LX.extra = E.length ? await extraTasks(D, x, E, at, studio) : undefined; await save(); }
  return json({ ok: true, extra: extraOf(LX.extra) || [], linked: (await D.prepare(Q + "k.invoice_id=? ORDER BY k.created_at").bind(x.id).all()).results.map(pick),
    open: (await D.prepare(Q + "k.client_email=? AND k.invoice_id IS NULL AND k.status NOT IN ('cancelled','rejected') ORDER BY k.created_at").bind(x.client_email).all()).results.map(pick) }); }
async function invoiceImportRead({ d, env, at }) { const b64 = String(d.data || ""); if (b64.length > 14e6) return json({ ok: false, error: "size" }, 413);
  let bytes; try { bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); } catch { return json({ ok: false, error: "file" }, 400); }
  if (!(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) return json({ ok: false, error: "pdf" }, 400);   // %PDF
  const key = "imp:" + randHex(8); await env.EB.put(key, bytes, { metadata: { name: clip(d.name, 120), at } });
  return json({ ok: true, key, ...(await readInvoicePdf(env, bytes, d.name)) }); }
// carrying unused units into a month, by hand: the panel offers what was left last month, the studio decides
// the client's package itself, saved from their profile
async function unbilled({ d, D }) { const email = clip(d.email, 254).toLowerCase(); return json({ ok: true, ...(await unbilledOf(D, email)) }); }
async function creditAdd({ d, D, at, studio }) {   // an advance («سلفة») the client sent before the work is done
  const email = clip(d.email, 254).toLowerCase(); if (!isEmail(email)) return json({ ok: false, error: "email" }, 400);
  const a = amt(d.amount); if (!(a > 0)) return json({ ok: false, error: "amount" }, 400);
  await D.prepare("INSERT INTO credits (id, email, amount, currency, method, note, date, invoice_id, created_at) VALUES (?,?,?,?,?,?,?,NULL,?)")
    .bind("cr_" + randHex(6), email, a, clip(d.currency, 8) || "$", clip(d.method, 80), clip(d.note, 300), isDate(d.date) ? d.date : today(), at).run();
  await act(D, { ...studio, client_email: email, kind: "credit_added", data: { amount: a, cur: clip(d.currency, 8) || "$" } });
  return json({ ok: true, credit: await creditOf(D, email) });
}
async function creditDel({ d, D }) { const r = await D.prepare("SELECT * FROM credits WHERE id=? AND invoice_id IS NULL").bind(clip(d.id, 20)).first(); if (!r) return json({ ok: false }, 404);
  if (r.amount > (await creditOf(D, r.email)) + 0.009) return json({ ok: false, error: "used" }, 409);   // already spent on an invoice
  await D.prepare("DELETE FROM credits WHERE id=?").bind(r.id).run(); return json({ ok: true }); }
async function clientTerms({ d, env, D, at, studio }) {
  const email = clip(d.email, 254).toLowerCase(); if (!isEmail(email)) return json({ ok: false, error: "email" }, 400);
  if (!(await clientRow(D, email))) { const u = await userOf(env, email); if (!u) return json({ ok: false, error: "client" }, 404); await ensureClients(D, [{ email, name: u.name }]); }
  const was = await agreementOf(D, email), terms = cleanTerms(d.terms);
  await D.prepare("UPDATE clients SET terms=?, updated_at=? WHERE email=?").bind(terms, at, email).run();
  // a renamed unit takes its tasks along: a task's kind is its unit's name
  for (const u of (terms && JSON.parse(terms).units) || []) { const o = was && was.terms.units.find(x => x.id === u.id); if (o && o.name !== u.name) await D.prepare("UPDATE tasks SET type=? WHERE client_email=? AND unit=? AND type=?").bind(u.name, email, u.id, o.name).run(); }
  await act(D, { ...studio, client_email: email, kind: "terms_set", data: { mode: d.terms && d.terms.mode || null } });
  return json({ ok: true });
}
// carrying unused units into a month, by hand, for the whole client: the panel offers what was left last month, the studio decides
async function carry({ d, D, at, studio }) {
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
    units: a.terms.units.filter(u => u.inc).map(u => ({ id: u.id, name: u.name, left: Math.max(0, u.inc + (+pc[u.id] || 0) - (used[u.id] || 0)) })) });
}
// a clean start for billing (test invoices): every client invoice, and the invoices on requests (the requests stay); the numbering starts again.
// preview first; with confirm a JSON copy goes to R2 before anything is removed
async function invoicesPurge({ d, env, D, at }) {
  const rows = (await D.prepare("SELECT * FROM invoices").all()).results, orders = [];
  await kvEach(env, "order:", async (k, o) => { if (o.invoice || (o.deposit && o.deposit.invoice)) orders.push([k, o]); });
  if (!d.confirm) return json({ ok: true, invoices: rows.length, orders: orders.length });
  if (env.R2) await env.R2.put("backups/purge/" + Date.now() + "-invoices.json", JSON.stringify({ at, invoices: rows, orders: orders.map(([k, o]) => ({ key: k, invoice: o.invoice || null, deposit: o.deposit || null })) })).catch(() => {});
  await D.prepare("DELETE FROM invoices").run();
  await D.batch([D.prepare("UPDATE tasks SET invoice_id=NULL WHERE invoice_id IS NOT NULL"), D.prepare("DELETE FROM pkg_billed"), D.prepare("DELETE FROM pkg_pay"), D.prepare("DELETE FROM credits WHERE invoice_id IS NOT NULL")]);
  for (const [k, o] of orders) { delete o.invoice; if (o.deposit) delete o.deposit.invoice; await env.EB.put(k, JSON.stringify(o)); }
  await table(env, "seq");
  await D.prepare("DELETE FROM seq WHERE name='inv'").run(); await env.EB.put("invseq", "0");
  return json({ ok: true, invoices: rows.length, orders: orders.length });
}
async function monthBill({ d, env, D }) {
  const email = d.email ? clip(d.email, 254).toLowerCase() : ((await D.prepare("SELECT client_email FROM projects WHERE id=?").bind(clip(d.project, 40)).first()) || {}).client_email;
  const a = email && await agreementOf(D, email); if (!a) return json({ ok: false, error: "terms" }, 404);
  const month = /^\d{4}-\d{2}$/.test(d.month || "") ? d.month : monthOf(now()), c = await clientRow(D, email), u = await userOf(env, email);
  return json({ ok: true, email, project: "", cur: a.terms.cur, month, items: await monthLines(D, email, month),
    title: ((c && (c.company || c.name)) || (u && u.name) || email) + " · " + new Date(month + "-15T12:00:00Z").toLocaleDateString("ar-u-nu-latn", { month: "long", year: "numeric" }) });
}
// the actions this file answers, by the name the panel sends
export const actions = {
  invoice, invoicePay: invoiceStep, invoicePayEdit: invoiceStep, invoiceUnpay: invoiceStep, invoiceStatus: invoiceStep, invoiceSend: invoiceStep, invoiceRemind: invoiceStep,
  invoiceDelete: invoiceStep, invoiceCover, invoiceImportRead, unbilled, creditAdd, creditDel, clientTerms, carryInfo: carry, carrySave: carry,
  invoicesPurge, monthBill,
};
