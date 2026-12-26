// Invoices: reading and cleaning them, the printable page and the e-mail ticket, the work an invoice covers, and
// reading an older invoice from its PDF. (Part of /api/work: see core.js for the order of the parts.)
import { SITE, h, ticketHTML, fmt } from "../shared.js";
import { today, isDate, clip } from "./core.js";
import { amt, agreementOf } from "./agreement.js";
export async function releaseInvoice(D, id){ await D.batch([D.prepare("UPDATE tasks SET invoice_id=NULL WHERE invoice_id=?").bind(id), D.prepare("DELETE FROM pkg_billed WHERE invoice_id=?").bind(id), D.prepare("DELETE FROM pkg_pay WHERE invoice_id=?").bind(id), D.prepare("DELETE FROM credits WHERE invoice_id=?").bind(id)]); }

// ==== billing (phase 6) ====
export const money = n => Math.round((+n || 0) * 100) / 100;
export const effStatus = (x, td) => ((x.status === "pending" || x.status === "partial") && x.due_date && x.due_date < td) ? "overdue" : x.status;
export function parseI(x, td){ if (!x) return x; try { x.items = JSON.parse(x.items || "[]"); } catch { x.items = []; }
  // an invoice's «project» is what its own lines name (one, several, or none for the package), never the project it happened to be created from
  x.project_name = [...new Set(x.items.map(i => i.pname).filter(Boolean))].join(" · "); try { x.source = x.source ? JSON.parse(x.source) : null; } catch { x.source = null; } try { x.annex = x.annex ? JSON.parse(x.annex) : []; } catch { x.annex = []; } try { x.payments = JSON.parse(x.payments || "[]"); } catch { x.payments = []; }
  x.state = effStatus(x, td || today()); x.balance = x.status === "cancelled" || x.status === "refunded" ? 0 : Math.max(0, money(x.total - x.paid)); return x; }
export function cleanItems(list){ return (Array.isArray(list) ? list : []).slice(0, 60).map(i => ({ desc: clip(i && i.desc, 200), qty: Math.max(0.01, Math.min(9999, +(i && i.qty) || 1)), unit: money(i && i.unit), project: clip(i && i.project, 40), ...(i && i.group === "pkg" ? { group: "pkg" } : {}) })).filter(i => i.desc); }
// lines under their project's heading when an invoice spans more than one
function invGroups(items, en){ const g = []; for (const i of items) { const k = i.pname || (i.group === "pkg" && !i.project ? (en ? "Package" : "الباقة") : ""); let x = g.find(y => y.k === k); if (!x) g.push(x = { k, items: [] }); x.items.push(i); }
  return g.sort((a, b) => (a.k === "") - (b.k === "")); }
function invCovers(x, en){ let s = null; try { s = JSON.parse(x.scope || "null"); } catch {}
  if (s === "all") return en ? "All projects" : "كل المشاريع";
  const names = [...new Set(x.items.map(i => i.pname).filter(Boolean))]; return names.length ? names.join(en ? ", " : "، ") : (x.project_name || ""); }
export const BILL_ST = { ar: { pending:"بانتظار الدفع", partial:"مدفوعة جزئياً", paid:"مدفوعة", overdue:"متأخرة", cancelled:"ملغاة", refunded:"مستردة" },
                  en: { pending:"Awaiting payment", partial:"Partially paid", paid:"Paid", overdue:"Overdue", cancelled:"Cancelled", refunded:"Refunded" } };
const BILL_T = {
  ar: { title:"فاتورة", no:"رقم الفاتورة", issued:"تاريخ الإصدار", due:"تاريخ الاستحقاق", period:"الفترة", from:"من", to:"إلى", desc:"البيان", qty:"الكمية", unit:"سعر الوحدة", amount:"المبلغ",
        sub:"المجموع", disc:"خصم", total:"الإجمالي", paid:"المدفوع", bal:"المتبقي", refunded:"المسترد", status:"الحالة", method:"طريقة الدفع", paidOn:"تاريخ آخر دفعة", project:"المشروع", svc:"مونتاج · موشن غرافيك · أفلام",
        note:{ open:"يُرجى السداد قبل تاريخ الاستحقاق، وتجد تفاصيل الدفع لدى الاستوديو.", paid:"شكراً لتعاملك مع Eyeblink Studio.", cancelled:"أُلغيت هذه الفاتورة، ولا يترتب عليها أي مبلغ.", refunded:"أُعيد المبلغ الموضّح أعلاه." } },
  en: { title:"Invoice", no:"Invoice no.", issued:"Issue date", due:"Due date", period:"Period", from:"From", to:"Bill to", desc:"Description", qty:"Qty", unit:"Unit price", amount:"Amount",
        sub:"Subtotal", disc:"Discount", total:"Total", paid:"Paid", bal:"Balance due", refunded:"Refunded", status:"Status", method:"Payment method", paidOn:"Last payment", project:"Project", svc:"Video editing · Motion graphics · Film",
        note:{ open:"Please pay before the due date; the studio will share the payment details.", paid:"Thank you for working with Eyeblink Studio.", cancelled:"This invoice was cancelled and nothing is due.", refunded:"The amount shown above was refunded." } } };
// the printable invoice (26 Nov): the studio on the right and «invoice» on the left in both languages, one rule under the contact lines,
// the dates on top, each figure once (amounts in the totals, the state at the foot), every figure on the same edge as its column's head
function billHTML(x, cl, lang, opt){
  opt = opt || {}; const en = lang === "en", L = BILL_T[en ? "en" : "ar"], S = BILL_ST[en ? "en" : "ar"], c = x.currency || "$";
  const dt = v => v ? new Date(v.length === 10 ? v + "T12:00:00Z" : v).toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { year: "numeric", month: "long", day: "numeric" }) : "—";
  const N = v => `<bdi dir="ltr">${v}</bdi>`, sub = x.items.reduce((a, i) => a + i.unit * i.qty, 0), last = x.payments.length ? x.payments[x.payments.length - 1] : null, st = x.state || x.status;
  const tone = { paid: "ok", partial: "part", pending: "part", overdue: "late", cancelled: "off", refunded: "off" }[st] || "part";
  const state = st === "paid" ? (en ? "Paid in full" : "مدفوعة بالكامل") : (S[st] || st);
  const side = st === "paid" && last ? (en ? "Last payment " : "آخر دفعة ") + dt(last.date || last.at) + (last.method ? " · " + h(last.method) : "")
    : st === "cancelled" || st === "refunded" ? L.note[st] : x.due_date ? (en ? "Due by " : x.paid > 0 ? "المتبقي مستحق حتى " : "مستحقة حتى ") + dt(x.due_date) : L.note.open;
  const rows = invGroups(x.items, en).flatMap((g, _, all) => (all.length > 1 ? [{ head: g.k || (en ? "Other items" : "بنود أخرى") }] : []).concat(g.items))
    .map(i => i.head ? `<tr class="g"><td colspan="4">${h(i.head)}</td></tr>` : `<tr><td>${h(i.desc)}</td><td class="q">${N(i.qty)}</td><td class="u">${N(fmt(i.unit, c))}</td><td class="a">${N(fmt(i.unit * i.qty, c))}</td></tr>`).join("");
  const sumRow = (k, v, cls) => `<div${cls ? ` class="${cls}"` : ""}><span>${k}</span><span>${N(v)}</span></div>`;
  const R = (x.annex || []).length ? annexRows(x.annex, en) : [], W = opt.work && (opt.work.rows.length || opt.work.cover) ? opt.work : null, RW = W ? W.rows : R;   // live work when the page has it
  return `<style>
@font-face{font-family:"EB Hay";src:url(/assets/fonts/hayyakum-regular.woff2) format("woff2");font-weight:400}@font-face{font-family:"EB Hay";src:url(/assets/fonts/hayyakum-medium.woff2) format("woff2");font-weight:600 700}
@font-face{font-family:"EB Man";src:url(/assets/fonts/manrope-400.woff2) format("woff2");font-weight:400}@font-face{font-family:"EB Man";src:url(/assets/fonts/manrope-600.woff2) format("woff2");font-weight:600 700}
@font-face{font-family:"EB Osw";src:url(/assets/fonts/oswald-400.woff2) format("woff2");font-weight:400 500}
.ebi{box-sizing:border-box;max-width:780px;margin:0 auto;background:#fff;color:#14172b;padding:48px 50px 30px;font:13.5px/1.65 "EB Hay","EB Man",Tahoma,Arial,sans-serif;font-variant-ligatures:no-common-ligatures;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.ebi[dir=ltr]{font-family:"EB Man",Arial,sans-serif}.ebi *{box-sizing:border-box}
.ebi .hd{display:flex;flex-direction:row-reverse;justify-content:space-between;align-items:center;gap:20px;direction:ltr}.ebi .br{min-width:0}
.ebi .br img{height:34px;width:auto;max-width:100%;display:block}.ebi .br bdi,.ebi .pt bdi{font-family:"EB Man",Arial,sans-serif;font-size:12px;color:#6b7286}
.ebi .tt{text-align:left}.ebi .tt b{display:block;font-size:30px;font-weight:700;line-height:1}.ebi .tt span{display:block;font:400 14px "EB Osw",Arial,sans-serif;color:#6b7286;margin-top:10px;letter-spacing:.04em}
.ebi .rl+.pt{border-top:0;margin-top:0;padding-top:0}
/* the dates: one line under the top, a hairline between them; centred in Arabic, from the left edge in English */
.ebi .dts{display:flex;flex-wrap:wrap;align-items:center;gap:8px 22px;margin-top:24px;font-size:12.5px}.ebi[dir=rtl] .dts{justify-content:center}.ebi[dir=ltr] .dts{justify-content:flex-start}
.ebi .dts span{display:inline-flex;gap:10px;align-items:baseline}.ebi .dts small{margin:0;font-size:12px}.ebi .dts b{font-weight:600}.ebi .dts i,.ebi .ct i{width:1px;height:13px;background:#c9cdd8;flex:none}
.ebi .rl{height:1.5px;background:#14172b;margin:16px 0 22px}
.ebi .mt{display:flex;gap:44px;flex-wrap:wrap}.ebi small{display:block;font-size:11px;color:#6b7286;margin-bottom:2px}.ebi .mt b{font-weight:600}
.ebi .pt{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:24px;padding:18px 0;border-top:1px solid #e7e9f0;border-bottom:1px solid #e7e9f0}.ebi .pt b{display:block;font-size:14px}.ebi .pt bdi{display:block}.ebi[dir=rtl] .pt bdi{text-align:right}
.ebi .ti{margin-top:22px;font-size:14.5px;font-weight:700}
.ebi table{width:100%;border-collapse:collapse;margin-top:22px}
.ebi th{font-size:11px;font-weight:600;color:#6b7286;padding:0 0 10px;border-bottom:1.5px solid #14172b;text-align:start;white-space:nowrap}
.ebi td{padding:12px 0;border-bottom:1px solid #eef0f5;vertical-align:top}
.ebi .q,.ebi .u,.ebi .a{text-align:center}.ebi .q{width:96px}.ebi .u,.ebi .a{width:128px}.ebi td.q,.ebi td.u,.ebi td.a{font:400 14px "EB Osw",Arial,sans-serif;white-space:nowrap}.ebi td.u{color:#6b7286}
.ebi .g td{padding:18px 0 4px;border:0;font-size:11.5px;font-weight:700;color:#1C45E6}
.ebi .sm{width:300px;max-width:100%;margin-inline-start:auto;margin-top:14px}.ebi .sm div{display:flex;justify-content:space-between;padding:6px 0}.ebi .sm span:last-child{font:400 14px "EB Osw",Arial,sans-serif}
.ebi .sm .tot{border-top:1.5px solid #14172b;margin-top:6px;padding-top:12px;font-weight:700;font-size:16px}.ebi .sm .tot span:last-child{font-size:20px;font-weight:500}
.ebi .st{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:22px;padding:12px 16px;border-radius:12px;background:#f6f7fa}
.ebi .pl{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:700}.ebi .pl::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor}
.ebi .ok{color:#13794a}.ebi .part{color:#B45309}.ebi .late{color:#b42318}.ebi .off{color:#6b7286}.ebi .st small{margin:0;font-size:12px}
.ebi .nt{margin-top:18px;font-size:12.5px;line-height:1.75}
.ebi .ax{margin-top:26px}.ebi .ax h4{margin:0;font-size:11.5px;color:#1C45E6}.ebi .ax table{margin-top:8px}.ebi .ax th{border-bottom-width:1px}.ebi .ax td{padding:8px 0;font-size:12.5px}.ebi .ax .k{color:#1C45E6}.ebi .ax .d{width:120px;text-align:end;color:#6b7286}.ebi .ax .n{font-size:11px;color:#6b7286;margin-top:8px}
/* text typed in the other language (an Arabic line on an English invoice, or the reverse) keeps its own direction; the column keeps its edge */
.ebi td,.ebi .ti,.ebi .pt b,.ebi .mt b,.ebi .st small{unicode-bidi:plaintext}
.ebi[dir=ltr] :is(td:not(.q,.u,.a,.d),.ti,.pt b,.mt b){text-align:left}.ebi[dir=rtl] :is(td:not(.q,.u,.a,.d),.ti,.pt b,.mt b){text-align:right}
.ebi .cvx{margin-top:26px}.ebi .cvx h4{margin:0 0 10px;font-size:11.5px;color:#1C45E6}.ebi .cvr{display:grid;grid-template-columns:80px 1fr auto;gap:12px;align-items:center;font-size:12.5px;padding:4px 0}
.ebi .sg{display:flex;height:8px;border-radius:4px;overflow:hidden;background:#eef0f5}.ebi .sg .a{background:#13794a}.ebi .sg .b{background:#F5C26B}.ebi .cn{font-size:12.5px;white-space:nowrap;color:#14172b}.ebi .cn b{font:400 13px "EB Osw",Arial,sans-serif}
.ebi .lg{display:flex;gap:16px;flex-wrap:wrap;margin-top:6px;font-size:11px;color:#6b7286}.ebi .lg i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-inline-end:5px;background:#eef0f5;vertical-align:middle}.ebi .lg i.a{background:#13794a}.ebi .lg i.b{background:#F5C26B}
.ebi .pb{height:4px;border-radius:2px;background:#eef0f5;margin:6px 0 12px;overflow:hidden}.ebi .pb i{display:block;height:100%;background:#13794a}
.ebi .cleft{margin-top:10px;padding:10px 12px;border-radius:10px;background:#f6f7fa;font-size:12.5px}.ebi .cdone{display:inline-flex;margin-top:10px;padding:6px 12px;border-radius:999px;background:#E7F8EF;color:#13794a;font-size:12.5px;font-weight:700}
.ebi .sd{color:#13794a;font-weight:600}.ebi .sw{color:#B45309;font-weight:600}.ebi .ax td.d small{display:block;margin:0;font-size:11px;color:#6b7286}
.ebi .ft{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:34px;padding-top:14px;border-top:1px solid #e7e9f0;font-size:11.5px;color:#6b7286}.ebi .ft .ct{display:inline-flex;align-items:center;gap:14px;direction:ltr;font:400 11.5px "EB Man",Arial,sans-serif;letter-spacing:.01em}
@media (max-width:620px){.ebi .br img{height:22px}.ebi .tt b{font-size:24px}.ebi .dts i{display:none}.ebi .dts{gap:4px 18px}.ebi{padding:26px 18px 20px}.ebi .mt{gap:22px}.ebi .q{width:56px}.ebi .u,.ebi .a{width:86px}}@media (max-width:400px){.ebi .pt{grid-template-columns:1fr}}
@media print{.ebi{padding:14mm 15mm 12mm;max-width:none}}
</style>
<div class="ebi" dir="${en ? "ltr" : "rtl"}" lang="${en ? "en" : "ar"}">
<div class="hd"><div class="br"><img src="${SITE}/assets/img/invoice-logo.png" alt="Eyeblink Studio"></div>
 <div class="tt"><b>${L.title}</b><span>${h(x.no)}</span></div></div>
<div class="dts"><span><small>${L.issued}</small><b>${dt(x.issue_date)}</b></span>${x.due_date && ["pending", "partial", "overdue"].includes(st) ? `<i></i><span><small>${L.due}</small><b>${dt(x.due_date)}</b></span>` : ""}${x.period ? `<i></i><span><small>${L.period}</small><b>${h(x.period)}</b></span>` : ""}</div>
<div class="rl"></div>
<div class="pt"><div><small>${L.from}</small><b>Eyeblink Studio</b></div>
 <div><small>${L.to}</small><b>${h(cl.name || x.client_email)}</b></div></div>
${x.title ? `<div class="ti">${h(x.title)}</div>` : ""}
<table><thead><tr><th>${L.desc}</th><th class="q">${L.qty}</th><th class="u">${L.unit}</th><th class="a">${L.amount}</th></tr></thead><tbody>${rows}</tbody></table>
<div class="sm">${x.discount ? sumRow(L.sub, fmt(sub, c)) + sumRow(L.disc, "−" + fmt(x.discount, c)) : ""}${sumRow(L.total, fmt(x.total, c), "tot")}${x.paid ? sumRow(L.paid, fmt(x.paid, c)) : ""}${x.refunded ? sumRow(L.refunded, "−" + fmt(x.refunded, c)) : ""}${st !== "paid" && st !== "cancelled" && st !== "refunded" ? sumRow(L.bal, fmt(x.balance, c)) : ""}</div>
<div class="st"><span class="pl ${tone}">${state}</span><small>${side}</small></div>
${x.note ? `<div class="nt">${h(x.note).replace(/\n/g, "<br>")}</div>` : ""}
${W && W.cover ? `<div class="cvx"><h4>${en ? "What this payment covers" : "ما تغطيه هذه الدفعة"}</h4>${W.cover.map(c => `<div class="cvr"><span>${h(c.name)}</span><div class="sg"><i class="a" style="width:${(c.done * 100 / c.n).toFixed(1)}%"></i><i class="b" style="width:${(c.wip * 100 / c.n).toFixed(1)}%"></i></div><span class="cn">${[c.done ? "<b>" + c.done + "</b>" + (en ? " delivered" : " سُلّم") : "", c.wip ? "<b>" + c.wip + "</b>" + (en ? " under way" : " جارٍ") : "", c.left ? "<b>" + c.left + "</b>" + (en ? " not started" : " متبقٍ") : ""].filter(Boolean).join(" · ") || "—"}</span></div>`).join("")}<div class="lg"><span><i class="a"></i>${en ? "Delivered" : "سُلّم"}</span><span><i class="b"></i>${en ? "Under way" : "قيد التنفيذ"}</span><span><i></i>${en ? "Not started" : "لم يبدأ بعد"}</span></div>
${W.complete ? `<div class="cdone">${en ? "✓ All the work this payment covers is delivered" : "✓ اكتمل كل الشغل المشمول بهذه الدفعة"}</div>` : W.cover.some(c => c.left) ? `<div class="cleft">${en ? "Still to come from this payment: " : "المتبقي من هذه الدفعة: "}<b>${unitsLeft(W.cover.filter(c => c.left), en)}</b></div>` : ""}</div>` : ""}
${RW.length ? `<div class="ax"><h4>${en ? "Work covered by this invoice" : "الأعمال المشمولة بهذه الفاتورة"}</h4>${W && W.rows.length ? `<div class="n" style="margin:0">${en ? W.rows.filter(r => r.done).length + " of " + W.rows.length + " delivered" : W.rows.filter(r => r.done).length + " من " + annexCount(W.rows.length, false) + " سُلّمت"}</div><div class="pb"><i style="width:${(W.rows.filter(r => r.done).length * 100 / W.rows.length).toFixed(1)}%"></i></div>` : ""}<table><thead><tr><th>${en ? "Work" : "العمل"}</th><th>${en ? "Project" : "البرنامج"}</th><th class="d">${W ? (en ? "Status" : "الحالة") : (en ? "Delivered" : "التسليم")}</th></tr></thead>
<tbody>${RW.map(r => `<tr><td>${h(r.t)}</td><td class="k">${h(r.k)}</td><td class="d">${W ? (r.done ? `<span class="sd">${en ? "Delivered" : "سُلّمت"}</span>${r.date ? `<small>${h(r.date)}</small>` : ""}` : `<span class="sw">${en ? "Under way" : "قيد التنفيذ"}</span>`) : h(r.date)}</td></tr>`).join("")}</tbody></table>${W && W.rows.length ? "" : `<div class="n">${annexCount(RW.length, en)}</div>`}</div>` : ""}
<div class="ft"><span>${en ? "Thank you for working with Eyeblink Studio" : "شكراً لتعاملك مع <bdi>Eyeblink Studio</bdi>"}</span><span class="ct"><bdi>www.eyeblinkstudio.com</bdi>${opt.email ? `<i></i><bdi>${h(opt.email)}</bdi>` : ""}</span></div>
</div>`;
}
// the invoice inside an e-mail: the cinema ticket (shared ticketHTML); the printable page (billPage) keeps the white document above
const BILL_TCOL = { pending:"#F0B43C", partial:"#F0B43C", paid:"#3DDC97", overdue:"#FF6B6B", cancelled:"#9AA6BF", refunded:"#8FA2FF" };
// «the work covered by this invoice» as rows: the work, its project, and when it was delivered
// ---- the work an invoice covers, read live: the tasks linked to it (each with its state), the units a package payment
// covers (videos, posters …) with how many were delivered, are under way, or have not started, and whether all of it is done ----
export async function invoiceWork(D, x, en){
  let L = {}; try { L = x.links ? (typeof x.links === "string" ? JSON.parse(x.links) : x.links) : {}; } catch {}
  const T = (await D.prepare("SELECT k.id, k.title, k.status, k.unit, k.completed_at, p.name AS pname, p.single FROM tasks k JOIN projects p ON p.id=k.project_id WHERE " + (x.id ? "k.invoice_id=?" : "k.id IN (SELECT value FROM json_each(?))") + " ORDER BY COALESCE(k.completed_at, k.created_at)").bind(x.id || JSON.stringify((L.tasks || []).slice(0, 400))).all()).results;
  const dd = v => v ? new Date(String(v).slice(0, 10) + "T12:00:00Z").toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { day: "numeric", month: "long" }) : "";
  const pn = r => r.single ? (en ? "One-off work" : "أعمال منفردة") : r.pname;
  const rows = T.map(r => ({ t: r.title, k: pn(r), done: r.status === "completed", date: dd(r.completed_at) }));
  // works an older invoice lists by name only (not linked): shown as delivered, as they were when it was issued
  const seen = new Set(T.map(r => r.title));
  for (const g of x.annex || []) for (const i of g.items) { const t = typeof i === "string" ? i : i.t; if (!seen.has(t)) rows.push({ t, k: g.k || "", done: true, date: typeof i === "string" ? "" : dd(i.d) }); }
  let cover = null;
  if (L.cover && Object.keys(L.cover).length) { const ag = await agreementOf(D, x.client_email), U = (ag && ag.terms.units) || [];
    cover = Object.entries(L.cover).map(([id, n]) => { const u = U.find(v => v.id === id), mine = T.filter(r => r.unit === id), done = mine.filter(r => r.status === "completed").length, wip = mine.length - done;
      return { name: u ? u.name : id, n: +n, done: Math.min(done, +n), wip: Math.max(0, Math.min(wip, +n - done)), left: Math.max(0, +n - done - wip) }; }).filter(c => c.n > 0); }
  for (const e of extraOf(L.extra) || []) { const s = extraState(e, T); (cover = cover || []).push({ name: e.name, n: e.n, done: s.done, wip: s.wip, left: e.n - s.done - s.wip }); }
  const n = cover ? cover.reduce((a, c) => a + c.n, 0) : 0, done = cover ? cover.reduce((a, c) => a + c.done, 0) : 0;
  return { rows, cover, n, done, complete: !!cover && n > 0 && done >= n && rows.every(r => r.done) };
}
// an item the payment covers beside the package units (a programme's logo, an episode or a promo ordered on its own): no price.
// Since 7 Dec each one is real work: its tasks (one per unit, made by the studio's money.js) carry its state and reach the reports;
// «task» is an older item linked to one existing task, «project» only asks where its tasks go, «auto» marks tasks the invoice made
export function extraOf(a){ if (!Array.isArray(a)) return undefined; const out = a.slice(0, 10).map((e, i) => ({ id: clip(e && e.id, 12) || "x" + (i + 1), name: clip(e && e.name, 80), n: Math.max(1, Math.min(99, Math.round(+(e && e.n)) || 1)), st: ["todo", "wip", "done"].includes(e && e.st) ? e.st : "todo",
    ...(e && e.task ? { task: clip(e.task, 40) } : {}), ...(e && Array.isArray(e.tasks) && e.tasks.length ? { tasks: e.tasks.slice(0, 99).map(t => clip(t, 40)).filter(Boolean) } : {}),
    ...(e && e.project ? { project: clip(e.project, 40) } : {}), ...(e && e.auto ? { auto: 1 } : {}) })).filter(e => e.name);
  return out.length ? out : undefined; }
export const extraIds = e => e.tasks || (e.task ? [e.task] : []);
// a task not yet begun: asked, being looked at, waiting on the client, or agreed with a date
export const NOT_BEGUN = ["new", "review", "info", "accepted"];
// the item's state and its units done and under way, from its tasks (cancelled ones aside); an item with no task keeps the state chosen for it,
// and one whose tasks do not match its count (an older item on a single task) moves all its units together
function extraState(e, T){ const ids = extraIds(e), mine = T.filter(r => ids.includes(r.id) && r.status !== "cancelled" && r.status !== "rejected"), all = (st) => ({ st, done: st === "done" ? e.n : 0, wip: st === "wip" ? e.n : 0 });
  if (!mine.length) return all(e.st);
  const done = mine.filter(r => r.status === "completed").length, wip = mine.filter(r => r.status !== "completed" && !NOT_BEGUN.includes(r.status)).length, st = done === mine.length ? "done" : done || wip ? "wip" : "todo";
  return mine.length === e.n ? { st, done, wip } : all(st); }
// the lists: a small work state for each invoice that covers package units («work 10 of 18» / «work complete»)
// «two videos and 5 posters»: Arabic number agreement for the usual unit names, «name: n» for any other
const UNF = { "فيديو": ["فيديوان", "فيديوهات"], "بوستر": ["بوستران", "بوسترات"], "كاروسيل": ["كاروسيلان", "كاروسيلات"], "ستوري": ["ستوريان", "ستوريات"], "تصميم": ["تصميمان", "تصاميم"], "حلقة": ["حلقتان", "حلقات"], "ريل": ["ريلان", "ريلز"], "صورة": ["صورتان", "صور"], "إعلان": ["إعلانان", "إعلانات"], "منشور": ["منشوران", "منشورات"] };
function unitsLeft(L, en){ const one = c => { if (en) return "<bdi>" + c.left + " " + h(c.name) + "</bdi>"; const f = UNF[String(c.name).trim()];
    if (!f) return h(c.name) + ": " + c.left; return c.left === 1 ? h(c.name) + (/ة$/.test(c.name) ? " واحدة" : " واحد") : c.left === 2 ? f[0] : c.left + " " + (c.left <= 10 ? f[1] : h(c.name)); };
  const p = L.map(one); return p.length < 2 ? p.join("") : en ? p.slice(0, -1).join(", ") + " and " + p[p.length - 1] : p.slice(0, -1).join("، ") + " و" + p[p.length - 1]; }
// the units a payment covers, kept only for units of the client's package (0–999 each)
export async function coverOf(D, email, c){ if (!c || typeof c !== "object") return undefined; const ag = await agreementOf(D, email), U = (ag && ag.terms.units) || [], out = {};
  for (const u of U) { const n = Math.round(+c[u.id]); if (n > 0) out[u.id] = Math.min(999, n); } return Object.keys(out).length ? out : undefined; }
export async function workBadges(D, list){
  const withCover = list.filter(x => { if (x.status === "cancelled" || x.status === "refunded") return false; try { const L = typeof x.links === "string" ? JSON.parse(x.links || "{}") : (x.links || {}); x._cover = L.cover || {}; x._extra = extraOf(L.extra) || []; return Object.keys(x._cover).length || x._extra.length; } catch { return false; } });
  if (!withCover.length) return list;
  const ids = withCover.map(x => x.id), R = (await D.prepare(`SELECT id, ref, invoice_id, unit, status FROM tasks WHERE invoice_id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all()).results;
  for (const x of withCover) { const mine = R.filter(r => r.invoice_id === x.id); let n = 0, done = 0;
    for (const [id, c] of Object.entries(x._cover)) { n += +c; done += Math.min(+c, mine.filter(r => r.unit === id && r.status === "completed").length); }
    x.xs = {}; for (const e of x._extra) { const s = extraState(e, mine); n += e.n; done += s.done; x.xs[e.id] = { st: s.st, refs: mine.filter(r => extraIds(e).includes(r.id)).map(r => r.ref) }; }
    x.work = { n, done, complete: n > 0 && done >= n && mine.every(r => r.status === "completed") }; }
  for (const x of list) { delete x._cover; delete x._extra; }
  return list;
}
function annexRows(annex, en){ const dd = v => v ? new Date(v + "T12:00:00Z").toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { day: "numeric", month: "long" }) : "—";
  return [].concat(...(annex || []).map(g => g.items.map(i => typeof i === "string" ? { t: i, k: g.k || "", date: "—" } : { t: i.t, k: g.k || "", date: dd(i.d) }))); }
const annexCount = (n, en) => en ? n + (n === 1 ? " work" : " works") : n === 1 ? "عمل واحد" : n === 2 ? "عملان" : n <= 10 ? n + " أعمال" : n + " عملاً";
function annexTicket(annex, en){ const R = annexRows(annex, en); if (!R.length) return ""; const s = en ? "left" : "right", e = en ? "right" : "left", D = `dir="${en ? "ltr" : "rtl"}"`;
  const F = en ? "font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;" : "font-family:'Segoe UI',Tahoma,'Geeza Pro',Arial,sans-serif;", ah = `${F}padding:0 0 6px;border-bottom:1px solid #24306A;font-size:11px;color:#9FB0CC;`, ad = `${F}padding:8px 0;border-bottom:1px solid #1B2556;font-size:13px;`, more = R.length - 8;
  return `<div ${D} style="${F}margin-top:20px;font-size:11.5px;font-weight:700;letter-spacing:.04em;color:#3FE0E8;text-align:${s}">${en ? "Work covered by this invoice" : "الأعمال المشمولة بهذه الفاتورة"}</div>
<table role="presentation" ${D} width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:8px"><tr><td style="${ah}text-align:${s}">${en ? "Work" : "العمل"}</td><td style="${ah}text-align:${s}">${en ? "Project" : "البرنامج"}</td><td style="${ah}text-align:${e}">${en ? "Delivered" : "التسليم"}</td></tr>
${R.slice(0, 8).map(r => `<tr><td style="${ad}color:#EEF2F6;text-align:${s}">${h(r.t)}</td><td style="${ad}color:#9FB0CC;text-align:${s}">${h(r.k)}</td><td style="${ad}color:#9FB0CC;text-align:${e};white-space:nowrap">${h(r.date)}</td></tr>`).join("")}
<tr><td colspan="3" style="${F}padding:8px 0 0;font-size:12px;color:#9FB0CC;text-align:${s}">${more > 0 ? (en ? `and ${more} more · the full list is on the invoice` : `و${annexCount(more, false)} أخرى · القائمة كاملة في الفاتورة`) : annexCount(R.length, en)}</td></tr></table>`; }
// ---- past invoices (sent as PDF before the workspace): the file is kept, read, and the studio reviews what was read before it is saved ----
const IMP_PROMPT = `You read one invoice and return ONLY a JSON object, no prose:
{"no":"invoice number as printed","issue_date":"YYYY-MM-DD","currency":"$ or the code/symbol printed","items":[{"desc":"line text as printed","qty":1,"unit":0}],"total":0,"paid":true|false,"paid_date":"YYYY-MM-DD or empty","method":"payment method as printed or empty","unsure":["names of fields you are not sure about"]}
Dates printed as DD/MM/YYYY are day first. Keep Arabic text as written. Never invent a line; if a field is not printed leave it empty.`;
export async function readInvoicePdf(env, bytes, name){
  let text = ""; try { const r = await env.AI.toMarkdown([{ name: name || "invoice.pdf", blob: new Blob([bytes], { type: "application/pdf" }) }]); text = String((r && r[0] && r[0].data) || "").trim(); } catch {}
  if (text.replace(/\s/g, "").length < 20) return { text: false, fields: null };   // a scanned picture with no text: filled by hand
  try { const r = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: [{ role: "system", content: IMP_PROMPT }, { role: "user", content: text.slice(0, 12000) }], temperature: 0, max_tokens: 1500 });
    const t = typeof r?.response === "string" ? r.response : JSON.stringify(r?.response ?? ""), m = t.match(/\{[\s\S]*\}/); const f = m ? JSON.parse(m[0]) : null;
    if (!f) return { text: true, fields: null };
    return { text: true, fields: { no: clip(f.no, 40), issue_date: isDate(f.issue_date) ? f.issue_date : "", currency: clip(f.currency, 8) || "$", total: amt(f.total), paid: !!f.paid, paid_date: isDate(f.paid_date) ? f.paid_date : "", method: clip(f.method, 60),
      items: (Array.isArray(f.items) ? f.items : []).slice(0, 40).map(x => ({ desc: clip(x && x.desc, 200), qty: Math.max(0.01, +(x && x.qty) || 1), unit: amt(x && x.unit) })).filter(x => x.desc), unsure: (Array.isArray(f.unsure) ? f.unsure : []).map(x => clip(x, 30)).slice(0, 12) } };
  } catch { return { text: true, fields: null }; } }
export function billTicket(x, lang, intro, link){
  const en = lang === "en", L = BILL_T[en ? "en" : "ar"], S = BILL_ST[en ? "en" : "ar"], c = x.currency || "$", st = x.state || x.status;
  const dt = v => v ? new Date(v.length === 10 ? v + "T12:00:00Z" : v).toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { year:"numeric", month:"long", day:"numeric" }) : "—";
  const open = st === "pending" || st === "partial" || st === "overdue", B = s => '<b style="color:#fff">' + h(s) + "</b>";
  const cap = open ? (st === "overdue" ? (en ? "Due since " : "مستحقة منذ ") + B(dt(x.due_date)) : (en ? "Amount due · by " : "المبلغ المستحق · حتى ") + B(dt(x.due_date)))
            : st === "paid" ? (en ? "Paid in full · thank you" : "مدفوعة بالكامل · شكراً لك") : h(S[st] || st);
  const G = invGroups(x.items, en), multi = G.length > 1;
  const items = [].concat(...G.map(g => (multi ? [{ head: g.k || (en ? "Other items" : "بنود أخرى") }] : []).concat(g.items.map(i => ({ name: i.desc, qty: i.qty, amount: fmt(i.unit * i.qty, c) })))))
    .concat(x.discount ? [{ name: L.disc, qty: 1, amount: "−" + fmt(x.discount, c) }] : []);
  const covers = invCovers(x, en);
  const totals = [[L.total, fmt(x.total, c)]].concat(x.paid ? [[L.paid, fmt(x.paid, c)]] : []).concat(x.refunded ? [[L.refunded, "−" + fmt(x.refunded, c)]] : [])
    .concat(st !== "cancelled" && st !== "refunded" ? [[L.bal, fmt(x.balance, c), 1, x.balance > 0 ? BILL_TCOL[st] : "#3DDC97"]] : []);
  return ticketHTML({ lang: en ? "en" : "ar", label: "INVOICE", amount: fmt(open ? x.balance : x.total, c), caption: cap + (covers ? '<br><span style="color:#9FB0CC">' + (multi || covers !== x.project_name ? (en ? "Covers: " : "تشمل: ") : h(L.project) + ": ") + h(covers) + "</span>" : ""),
    meta: [[L.no, x.no, 1], [L.issued, dt(x.issue_date)]], intro, lines: items, totals, after: annexTicket(x.annex, en), status: [S[st] || st, BILL_TCOL[st] || "#EEF2F6"],
    cta: [en ? "View the invoice" : "عرض الفاتورة", link], pdf: [en ? "Download PDF" : "تحميل PDF", SITE + "/api/work?invoiceDoc=" + encodeURIComponent(x.id)],
    note: (x.note ? h(x.note).replace(/\n/g, "<br>") + "<br>" : "") + h(L.note[st === "paid" ? "paid" : st === "cancelled" ? "cancelled" : st === "refunded" ? "refunded" : "open"]) });
}
export function billPage(x, cl, lang, opt){
  return `<!doctype html><html lang="${lang === "en" ? "en" : "ar"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h((lang === "en" ? "Invoice " : "فاتورة ") + x.no + (cl && cl.name ? " · " + cl.name : ""))} · Eyeblink Studio</title>
<style>@page{size:A4;margin:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}html,body{margin:0;background:#fff}body{padding:0}</style></head><body>${billHTML(x, cl, lang, opt).replace(SITE + "/assets/img/", "/assets/img/")}</body></html>`;
}
export async function invoiceOf(D, id){ return parseI(await D.prepare("SELECT i.*, p.name AS project_name FROM invoices i LEFT JOIN projects p ON p.id=i.project_id WHERE i.id=?").bind(clip(id, 40)).first()); }
export function invoiceArgs(x, kind){ return { t: { client_email: x.client_email, ref: "", title: x.title || x.no }, extra: { hash: "#w/invoices/" + x.id, inv: x, no: x.no, amount: fmt(x.total, x.currency), balance: fmt(x.balance, x.currency), paidNow: kind === "invoicePaid" && x.payments.length ? fmt(x.payments[x.payments.length - 1].amount, x.currency) : undefined, due: x.due_date } }; }
