// Eyeblink Digital in the workspace: a client's site, store, platform or app with its agreed value and its installments,
// and which of them an invoice is for (26 Dec). An invoice with no digital project is a content invoice, as every invoice
// was before. The installment's amount is what is kept; its percentage is read back from the project's value.
import { json, randHex } from "../../shared.js";
import { clip, today, act, userOf } from "../core.js";
import { money, effStatus, invoiceOf } from "../billing.js";
import { clientRow } from "../clients.js";
const KINDS = ["site", "store", "platform", "app"];
const ORD = ["الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة", "الحادية عشرة", "الثانية عشرة"];
// the invoice's title and line for one installment (i from 0, of n), in the client's language; no installment = extra work on the project
const titleOf = (name, i, n, en) => name + " · " + (i < 0 ? (en ? "Extra work" : "أعمال إضافية") : en ? `Payment ${i + 1} of ${n}` : `الدفعة ${i + 1} من ${n}`);
const lineOf = (label, i, en) => (en ? `Payment ${i + 1}: ` : `الدفعة ${ORD[i]}: `) + label;
// the digital projects (one client's, or all), each installment with the invoice that holds it: any invoice for it that is not cancelled
export async function dprojectsOf(D, langs, email){
  const W = email ? " WHERE client_email=?" : "", q = (sql) => { const s = D.prepare(sql); return (email ? s.bind(email) : s).all().then(r => r.results); };
  const P = await q("SELECT * FROM dprojects" + W + " ORDER BY created_at DESC"); if (!P.length) return [];
  const S = await q("SELECT * FROM dschedule" + W + " ORDER BY pos"), I = await q("SELECT id, no, dproject_id, dstage_id, status, due_date, total, currency, sent_at FROM invoices" + (W ? W + " AND" : " WHERE") + " dproject_id IS NOT NULL AND status<>'cancelled'");
  return P.map(p => { const en = langs[p.client_email] === "en", L = S.filter(s => s.dproject_id === p.id);
    return { id: p.id, client_email: p.client_email, kind: p.kind, name: p.name, value: p.value, currency: p.currency, extraTitle: titleOf(p.name, -1, 0, en), extras: I.filter(x => x.dproject_id === p.id && !x.dstage_id).length,
      stages: L.map((s, i) => { const x = I.find(v => v.dstage_id === s.id);
        return { id: s.id, label: s.label, amount: s.amount, pct: Math.round(s.amount / p.value * 1e4) / 100, title: titleOf(p.name, i, L.length, en), line: lineOf(s.label, i, en),
          invoice: x ? { id: x.id, no: x.no, state: x.sent_at ? effStatus(x, today()) : "draft", total: x.total, currency: x.currency } : null }; }) }; });
}
// what an invoice is for: { p, s } (both null for content; s null for extra work), or { bad } with the refusal. One live invoice for an installment
export async function invoiceFor(D, email, pid, sid, cur, self){
  if (!pid) return { p: null, s: null };
  const p = await D.prepare("SELECT currency FROM dprojects WHERE id=? AND client_email=?").bind(clip(pid, 40), email).first(); if (!p) return { bad: json({ ok: false, error: "dproject" }, 404) };
  if (!sid) return { p: clip(pid, 40), s: null };
  if (!(await D.prepare("SELECT 1 FROM dschedule WHERE id=? AND dproject_id=?").bind(clip(sid, 40), clip(pid, 40)).first())) return { bad: json({ ok: false, error: "dproject" }, 404) };
  if (p.currency !== cur) return { bad: json({ ok: false, error: "dcur" }, 409) };
  if (await stageTaken(D, clip(sid, 40), self)) return { bad: json({ ok: false, error: "stage taken" }, 409) };
  return { p: clip(pid, 40), s: clip(sid, 40) };
}
export const stageTaken = (D, sid, self) => D.prepare("SELECT 1 FROM invoices WHERE dstage_id=? AND status<>'cancelled' AND id<>?").bind(sid, self || "").first();
// an invoice that bills content work (tasks, package months, included items, an annex) stays a content invoice: that work is counted through it
async function hasContent(D, x){ let L = x.links || {}; try { if (typeof L === "string") L = JSON.parse(L) || {}; } catch { L = {}; }
  return !!(x.annex.length || (L.extra || []).length || Object.keys(L.cover || {}).length || await D.prepare("SELECT 1 FROM tasks WHERE invoice_id=?1 UNION ALL SELECT 1 FROM pkg_billed WHERE invoice_id=?1 UNION ALL SELECT 1 FROM pkg_pay WHERE invoice_id=?1").bind(x.id).first()); }
const langOf = async (env, email) => ({ [email]: ((await userOf(env, email)) || {}).lang });
// the project, saved whole. An installment that has an invoice stays exactly as it is; the others share what is left of the value by their percentages.
// «link» on an installment ties it to an invoice that was there before the project was written down, and the installment takes that invoice's amount
async function dprojectSave({ d, env, D, at, studio }) {
  const old = d.id ? await D.prepare("SELECT * FROM dprojects WHERE id=?").bind(clip(d.id, 40)).first() : null; if (d.id && !old) return json({ ok: false }, 404);
  const email = old ? old.client_email : clip(d.email, 254).toLowerCase(); if (!old && !(await userOf(env, email)) && !(await clientRow(D, email))) return json({ ok: false, error: "no account" }, 404);
  const name = clip(d.name, 80).trim(), kind = KINDS.includes(d.kind) ? d.kind : "", value = money(d.value), langs = await langOf(env, email);
  if (!name || !kind || !(value > 0)) return json({ ok: false, error: "dfields" }, 400);
  const prev = old ? (await dprojectsOf(D, langs, email)).find(p => p.id === old.id) : null, was = prev ? prev.stages : [];
  const cur = was.some(s => s.invoice) ? old.currency : clip(d.currency, 8).trim() || "$";   // amounts already invoiced keep the currency they were made in
  const list = (Array.isArray(d.schedule) ? d.schedule : []).slice(0, ORD.length).map(r => { const s = was.find(v => v.id === (r && r.id));
    return s && s.invoice ? { ...s, held: true } : { id: s ? s.id : "ds_" + randHex(6), label: clip(r && r.label, 140).trim(), pct: +(r && r.pct) || 0, link: clip(r && r.link, 40) }; });
  const links = list.filter(s => s.link); if (new Set(links.map(s => s.link)).size !== links.length) return json({ ok: false, error: "link" }, 409);
  for (const s of links) { const x = await invoiceOf(D, s.link); if (!x || x.client_email !== email || x.status === "cancelled" || x.dstage_id) return json({ ok: false, error: "link" }, 409);
    if (x.currency !== cur) return json({ ok: false, error: "dcur" }, 409); if (await hasContent(D, x)) return json({ ok: false, error: "content work" }, 409);
    s.from = x; s.amount = money(x.total); }
  const open = list.filter(s => !s.held && !s.from), held = money(list.reduce((a, s) => a + (s.held || s.from ? s.amount : 0), 0)), left = money(value - held), share = open.reduce((a, s) => a + s.pct, 0);
  if (new Set(list.map(s => s.id)).size !== list.length || was.some(s => s.invoice && !list.some(v => v.id === s.id))) return json({ ok: false, error: "stage used" }, 409);
  if (left < 0) return json({ ok: false, error: "below invoiced" }, 400);
  if (!list.length || list.some(s => !s.label) || open.some(s => !(s.pct > 0)) || (open.length ? Math.abs(held / value * 100 + share - 100) > 0.1 || !(left > 0) : left !== 0)) return json({ ok: false, error: "schedule" }, 400);
  let rest = left; open.forEach((s, i) => { s.amount = i === open.length - 1 ? rest : money(left * s.pct / share); rest = money(rest - s.amount); });
  if (list.some(s => !(s.amount > 0))) return json({ ok: false, error: "schedule" }, 400);
  const id = old ? old.id : "d_" + randHex(6), en = langs[email] === "en", run = [];
  for (const s of links) { const x = s.from; run.push(D.prepare("UPDATE invoices SET dproject_id=?, dstage_id=?, title=?, updated_at=? WHERE id=?").bind(id, s.id, x.title && !(prev && x.title === prev.extraTitle) ? x.title : titleOf(name, list.indexOf(s), list.length, en), at, x.id)); }
  // the project's name or the number of installments changed: its invoices follow in the title and line written for them (never in the studio's own words)
  if (old) for (const x of (await D.prepare("SELECT id, title, items, dstage_id FROM invoices WHERE dproject_id=? AND status<>'cancelled'").bind(old.id).all()).results) {
    if (links.some(s => s.from.id === x.id)) continue;
    const i = list.findIndex(s => s.id === x.dstage_id), o = i < 0 ? { title: prev.extraTitle } : was.find(s => s.id === x.dstage_id), title = x.title === o.title ? titleOf(name, i, list.length, en) : x.title;
    const items = i < 0 ? x.items : JSON.stringify(JSON.parse(x.items || "[]").map(v => v.desc === o.line ? { ...v, desc: lineOf(list[i].label, i, en) } : v));
    if (title !== x.title || items !== x.items) run.push(D.prepare("UPDATE invoices SET title=?, items=?, updated_at=? WHERE id=?").bind(title, items, at, x.id)); }
  // an installment taken out may still be named by a cancelled invoice: that one stays with the project, for no installment
  for (const s of was) if (!list.some(v => v.id === s.id)) run.push(D.prepare("UPDATE invoices SET dstage_id=NULL WHERE dstage_id=?").bind(s.id), D.prepare("DELETE FROM dschedule WHERE id=?").bind(s.id));
  await D.batch([D.prepare("INSERT INTO dprojects (id, client_email, kind, name, value, currency, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind, name=excluded.name, value=excluded.value, currency=excluded.currency, updated_at=excluded.updated_at")
      .bind(id, email, kind, name, value, cur, at, at),
    ...list.map((s, i) => D.prepare("INSERT INTO dschedule (id, dproject_id, client_email, pos, label, amount) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET pos=excluded.pos, label=excluded.label, amount=excluded.amount").bind(s.id, id, email, i, s.label, s.amount)), ...run]);
  await act(D, { ...studio, client_email: email, kind: old ? "dproject_updated" : "dproject_added", data: { name } });
  return json({ ok: true, id });
}
// a project written down by mistake: only while no live invoice is for it
async function dprojectDelete({ d, D, studio }) {
  const p = await D.prepare("SELECT * FROM dprojects WHERE id=?").bind(clip(d.id, 40)).first(); if (!p) return json({ ok: false }, 404);
  if (await D.prepare("SELECT 1 FROM invoices WHERE dproject_id=? AND status<>'cancelled'").bind(p.id).first()) return json({ ok: false, error: "project used" }, 409);
  await D.batch([D.prepare("UPDATE invoices SET dproject_id=NULL, dstage_id=NULL WHERE dproject_id=?").bind(p.id), D.prepare("DELETE FROM dschedule WHERE dproject_id=?").bind(p.id), D.prepare("DELETE FROM dprojects WHERE id=?").bind(p.id)]);
  await act(D, { ...studio, client_email: p.client_email, kind: "dproject_deleted", data: { name: p.name } });
  return json({ ok: true });
}
// an existing invoice is for something else than it says: content, an installment, or extra work. Quiet; the title follows unless the studio wrote its own
async function invoiceKind({ d, env, D, at, studio }) {
  const x = await invoiceOf(D, d.id); if (!x) return json({ ok: false }, 404);
  const t = await invoiceFor(D, x.client_email, d.dproject, d.dstage, x.currency, x.id); if (t.bad) return t.bad;
  if (t.p && !x.dproject_id && await hasContent(D, x)) return json({ ok: false, error: "content work" }, 409);
  const P = await dprojectsOf(D, await langOf(env, x.client_email), x.client_email);
  if (t.s && Math.abs(P.find(p => p.id === t.p).stages.find(s => s.id === t.s).amount - x.total) > 0.009) return json({ ok: false, error: "stage amount" }, 409);   // linked from the project's own form, the installment takes the invoice's amount
  const auto = (pid, sid) => { const p = P.find(v => v.id === pid); return !p ? "" : sid ? (p.stages.find(s => s.id === sid) || {}).title || "" : p.extraTitle; };
  const title = !x.title || x.title === auto(x.dproject_id, x.dstage_id) ? auto(t.p, t.s) : x.title;
  await D.prepare("UPDATE invoices SET dproject_id=?, dstage_id=?, title=?, updated_at=? WHERE id=?").bind(t.p, t.s, title, at, x.id).run();
  await act(D, { ...studio, client_email: x.client_email, kind: "invoice_kind", data: { no: x.no, to: auto(t.p, t.s) } });
  return json({ ok: true });
}
export const actions = { dprojectSave, dprojectDelete, invoiceKind };
