// Reports for the client: one project's month, and the period report on the client's own rhythm (the reel).
// (Part of /api/work: see core.js for the order of the parts.)
import { randHex, SITE, h, fmt } from "../shared.js";
import { OPEN, now, userOf, monthOf } from "./core.js";
import { carryOf, agreementOf, cycleLabel, usageOf, creditOf } from "./agreement.js";
import { money, parseI, BILL_ST } from "./billing.js";
export async function monthReport(D, p, month){
  const tasks = (await D.prepare("SELECT id, ref, title, status, created_at, completed_at, confirmed_date, over_quota, recurring FROM tasks WHERE project_id=?").bind(p.id).all()).results;
  const created = tasks.filter(t => monthOf(t.created_at) === month && !["cancelled","rejected"].includes(t.status));
  const done = tasks.filter(t => t.status === "completed" && monthOf(t.completed_at) === month);
  const dl = (await D.prepare("SELECT d.task_id, d.label, d.status, d.is_final, d.created_at FROM deliverables d WHERE d.project_id=?").bind(p.id).all()).results;
  const versions = dl.filter(x => monthOf(x.created_at) === month), rounds = versions.filter(x => x.status === "changes").length;
  const withDate = done.filter(t => t.confirmed_date), onTime = withDate.filter(t => String(t.completed_at).slice(0, 10) <= t.confirmed_date).length;
  const inv = (await D.prepare("SELECT no, title, currency, total, paid, status, due_date, issue_date, payments, sent_at FROM invoices WHERE (project_id=? OR scope LIKE ? OR scope=?) AND client_email=? AND sent_at IS NOT NULL").bind(p.id, '%"' + p.id + '"%', '"all"', p.client_email).all()).results.map(x => parseI(x));
  const issued = inv.filter(x => monthOf(x.issue_date) === month), paidIn = {};
  inv.forEach(x => x.payments.forEach(y => { if (monthOf(y.date || y.at) === month) paidIn[x.currency] = money((paidIn[x.currency] || 0) + y.amount); }));
  const open = tasks.filter(t => OPEN.includes(t.status)).length;
  return { month, project: { id: p.id, name: p.name, quota: p.quota || null }, created: created.length, completed: done.map(t => ({ ref: t.ref, title: t.title, completed_at: t.completed_at, confirmed_date: t.confirmed_date, on_time: !t.confirmed_date || String(t.completed_at).slice(0, 10) <= t.confirmed_date })),
    versions: versions.length, finals: versions.filter(x => x.is_final).length, rounds, on_time: withDate.length ? Math.round(onTime * 100 / withDate.length) : null, open, over_quota: created.filter(t => t.over_quota).length,
    invoices: issued.map(x => ({ no: x.no, title: x.title, total: x.total, currency: x.currency, state: x.state })), paid: paidIn };
}
const REP_T = { ar: { title:"التقرير الشهري", project:"المشروع", month:"الشهر", created:"مهام جديدة", completed:"مهام مكتملة", versions:"نسخ مُسلّمة", rounds:"جولات تعديل", ontime:"في الموعد", open:"مهام مفتوحة الآن", quota:"الحصة الشهرية",
    list:"المهام المكتملة", task:"المهمة", doneOn:"اكتملت", due:"الموعد المؤكد", inv:"الفواتير الصادرة", paid:"المدفوع خلال الشهر", none:"لا شيء خلال هذا الشهر.", over:"خارج الحصة", foot:"تقرير آلي من مساحة عمل Eyeblink Studio." },
  en: { title:"Monthly report", project:"Project", month:"Month", created:"New tasks", completed:"Completed tasks", versions:"Versions delivered", rounds:"Revision rounds", ontime:"On time", open:"Open tasks now", quota:"Monthly quota",
    list:"Completed tasks", task:"Task", doneOn:"Completed", due:"Confirmed date", inv:"Invoices issued", paid:"Paid this month", none:"Nothing this month.", over:"over quota", foot:"Generated from the Eyeblink Studio workspace." } };
function reportHTML(R, cl, lang){
  const en = lang === "en", L = REP_T[en ? "en" : "ar"], S = BILL_ST[en ? "en" : "ar"], dir = en ? "ltr" : "rtl", s = en ? "left" : "right", e = en ? "right" : "left";
  const F = "font-family:Arial,Helvetica,sans-serif;", ink = "#14172b", grey = "#6b7286", rule = "#e7e9f0", nb = "direction:ltr;unicode-bidi:isolate;white-space:nowrap;";
  const lab = `${F}font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:${grey};`;
  const mname = new Date(R.month + "-15T12:00:00Z").toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { month:"long", year:"numeric" });
  const dt = v => v ? new Date(String(v).length === 10 ? v + "T12:00:00Z" : v).toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { day:"numeric", month:"short" }) : "—";
  const quota = R.project.quota ? `${R.created} / ${R.project.quota}` : String(R.created);
  const cells = [[L.created, R.project.quota ? quota : R.created], [L.completed, R.completed.length], [L.versions, R.versions], [L.rounds, R.rounds], [L.ontime, R.on_time === null ? "—" : R.on_time + "%"], [L.open, R.open]];
  const paid = Object.keys(R.paid).map(c => fmt(R.paid[c], c)).join(" · ");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="${dir}" style="max-width:600px;margin:0 auto;background:#fff;border:1px solid ${rule};border-radius:10px;text-align:${s};-webkit-print-color-adjust:exact;print-color-adjust:exact">
<tr><td style="height:3px;line-height:3px;font-size:0;background:#2E62FF;background-image:linear-gradient(90deg,#3FE0E8,#2E62FF,#8B5CFF);border-radius:10px 10px 0 0">&nbsp;</td></tr>
<tr><td style="padding:26px 30px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
 <td style="vertical-align:middle;text-align:${s}"><img src="${SITE}/assets/img/invoice-logo.png" width="184" height="20" alt="Eyeblink Studio" style="display:inline-block;width:184px;height:20px;border:0"></td>
 <td style="vertical-align:middle;text-align:${e};${F}font-size:19px;font-weight:bold;color:${ink}">${L.title}</td></tr></table></td></tr>
<tr><td style="padding:20px 30px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
 <td style="text-align:${s}"><div style="${lab}">${L.project}</div><div style="${F}font-size:14px;font-weight:bold;color:${ink};margin-top:4px">${h(R.project.name)}</div><div style="${F}font-size:11.5px;color:${grey}">${h(cl.name || "")}</div></td>
 <td style="text-align:${e}"><div style="${lab}">${L.month}</div><div style="${F}font-size:14px;font-weight:bold;color:${ink};margin-top:4px">${mname}</div></td></tr></table></td></tr>
<tr><td style="padding:18px 30px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="6" style="border-collapse:separate">
 <tr>${cells.slice(0, 3).map(c => `<td style="width:33%;padding:12px;background:#f6f7fa;border-radius:8px;text-align:${s}"><div style="${F}font-size:20px;font-weight:bold;color:${ink};${nb}">${c[1]}</div><div style="${F}font-size:11px;color:${grey};margin-top:2px">${c[0]}</div></td>`).join("")}</tr>
 <tr>${cells.slice(3).map(c => `<td style="width:33%;padding:12px;background:#f6f7fa;border-radius:8px;text-align:${s}"><div style="${F}font-size:20px;font-weight:bold;color:${ink};${nb}">${c[1]}</div><div style="${F}font-size:11px;color:${grey};margin-top:2px">${c[0]}</div></td>`).join("")}</tr>
</table>${R.project.quota ? `<div style="${F}font-size:11px;color:${grey};padding:4px 6px 0">${L.quota}: ${R.project.quota}${R.over_quota ? " · " + R.over_quota + " " + L.over : ""}</div>` : ""}</td></tr>
<tr><td style="padding:20px 30px 0"><div style="${lab};padding-bottom:6px;border-bottom:1px solid ${ink}">${L.list}</div>
 ${R.completed.length ? R.completed.map(t => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid ${rule}"><tr><td style="padding:9px 0;${F}font-size:12.5px;color:${ink};text-align:${s}"><span style="${nb};color:${grey};font-size:11px">${h(t.ref)}</span> ${h(t.title)}</td><td style="padding:9px 0;${F}font-size:11.5px;color:${t.on_time ? "#127a3a" : "#b42318"};text-align:${e};white-space:nowrap">${dt(t.completed_at)}${t.confirmed_date ? " / " + dt(t.confirmed_date) : ""}</td></tr></table>`).join("") : `<div style="${F}font-size:12px;color:${grey};padding:10px 0">${L.none}</div>`}</td></tr>
${R.invoices.length || paid ? `<tr><td style="padding:20px 30px 0"><div style="${lab};padding-bottom:6px;border-bottom:1px solid ${ink}">${L.inv}</div>
 ${R.invoices.map(x => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid ${rule}"><tr><td style="padding:8px 0;${F}font-size:12px;color:${ink};text-align:${s}"><span style="${nb}">${h(x.no)}</span> ${h(x.title || "")}</td><td style="padding:8px 0;${F}font-size:12px;color:${ink};text-align:${e};${nb}">${fmt(x.total, x.currency)} · ${S[x.state] || x.state}</td></tr></table>`).join("")}
 ${paid ? `<div style="${F}font-size:12px;color:${ink};padding:8px 0">${L.paid}: <b style="${nb}">${paid}</b></div>` : ""}</td></tr>` : ""}
<tr><td style="padding:18px 30px 24px;${F}font-size:10.5px;color:${grey};text-align:${s}">${L.foot}</td></tr></table>`;
}
// the monthly report inside an e-mail: a dark scoreboard in the invoice ticket's family (one frame, white logo, the numbers first);
// the printable report page keeps the white document above. Tables and inline styles only.
export function reportCard(R, lang, intro, link){
  const en = lang === "en", L = REP_T[en ? "en" : "ar"], S = BILL_ST[en ? "en" : "ar"], rtl = !en, dr = rtl ? "rtl" : "ltr", s = rtl ? "right" : "left", e = rtl ? "left" : "right", D = `dir="${dr}"`;
  const F = rtl ? "font-family:'Segoe UI',Tahoma,'Geeza Pro',Arial,sans-serif;" : "font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;";
  const nb = "direction:ltr;unicode-bidi:isolate;white-space:nowrap;", line = "#1B2556";
  const mname = new Date(R.month + "-15T12:00:00Z").toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { month:"long", year:"numeric" });
  const dt = v => v ? new Date(String(v).length === 10 ? v + "T12:00:00Z" : v).toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { day:"numeric", month:"long" }) : "—";
  const pct = R.on_time === null ? null : R.on_time;
  const bar = (w, col) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:9px"><tr>${w > 0 ? `<td width="${w}%" height="4" bgcolor="${col}" style="height:4px;background:${col};border-radius:4px;font-size:0;line-height:0">&nbsp;</td>` : ""}${w < 100 ? `<td height="4" bgcolor="#24306A" style="height:4px;background:#24306A;border-radius:4px;font-size:0;line-height:0">&nbsp;</td>` : ""}</tr></table>`;
  const tile = (v, k) => `<td ${D} width="50%" bgcolor="#070C2A" style="${F}padding:12px 14px;background:#070C2A;border:1px solid ${line};border-radius:14px;text-align:${s};vertical-align:top"><div style="font-size:24px;font-weight:300;color:#EEF2F6;${nb}">${v}</div><div style="font-size:12px;color:#9FB0CC;margin-top:2px">${k}</div></td>`;
  const sec = t => `<div ${D} style="${F}margin:22px 0 2px;font-size:12px;color:#6F7FA0;text-align:${s}">${t}</div>`;
  const q = R.project.quota, used = R.created;
  return `<table role="presentation" ${D} width="100%" cellpadding="0" cellspacing="0" bgcolor="#0A1033" style="background:#0A1033;border:1px solid ${line};border-radius:22px;border-collapse:separate;overflow:hidden">
<tr><td ${D} bgcolor="#12298E" style="background-color:#12298E;background-image:radial-gradient(120% 140% at ${rtl?"0%":"100%"} 0%,#1C45E6 0%,#12298E 38%,#0A1033 82%);border-radius:21px 21px 0 0;padding:24px 24px 22px;text-align:${s}">
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
  <td style="text-align:${s};vertical-align:middle"><img src="${SITE}/assets/img/email-logo.png" width="132" alt="EYEBLINK STUDIO" style="display:inline-block;width:132px;height:auto;border:0"></td>
  <td style="text-align:${e};vertical-align:middle;font-family:Arial,Helvetica,sans-serif;font-size:10.5px;font-weight:bold;letter-spacing:.3em;color:#9FDCFF;${nb}">MONTHLY REPORT</td>
 </tr></table>
 <div ${D} style="${F}margin:22px 0 2px;font-size:30px;line-height:1.2;font-weight:300;color:#FFFFFF;text-align:${s}">${h(mname)}</div>
 <div ${D} style="${F}font-size:13.5px;color:#C3CEE2;text-align:${s}">${h(L.project)} <b style="color:#fff">${h(R.project.name)}</b></div>
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;border-top:1px solid #2B3C8F"><tr>
  <td ${D} width="50%" style="${F}padding-top:14px;vertical-align:top;text-align:${s}"><div style="font-size:46px;line-height:1;font-weight:200;color:#fff;${nb}">${R.completed.length}</div><div style="font-size:12px;color:#9FB0CC;margin-top:6px">${h(L.completed)}</div></td>
  <td ${D} width="50%" style="${F}padding-top:14px;vertical-align:top;text-align:${s}"><div style="font-size:46px;line-height:1;font-weight:200;color:#fff;${nb}">${pct === null ? "—" : pct + '<span style="font-size:22px">%</span>'}</div><div style="font-size:12px;color:#9FB0CC;margin-top:6px">${h(L.ontime)}</div>${pct === null ? "" : bar(pct, "#3DDC97")}</td>
 </tr></table>
</td></tr>
<tr><td ${D} style="padding:20px 24px 24px;text-align:${s}">
 ${intro ? `<p ${D} style="${F}margin:0 0 14px;font-size:14px;line-height:1.8;color:#C3CEE2">${intro}</p>` : ""}
 <table role="presentation" width="100%" cellpadding="0" cellspacing="8" style="border-collapse:separate;margin:0 -8px">
  <tr>${tile(R.created, h(L.created))}${tile(R.versions, h(L.versions))}</tr>
  <tr>${tile(R.rounds, h(L.rounds))}${tile(R.open, h(L.open))}</tr>
 </table>
 ${q ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px"><tr><td ${D} style="${F}font-size:12.5px;color:#AEBBD2;text-align:${s}">${h(L.quota)}${R.over_quota ? " · " + R.over_quota + " " + h(L.over) : ""}</td><td style="${F}font-size:12.5px;color:#AEBBD2;text-align:${e};${nb}">${used} / ${q}</td></tr></table>${bar(Math.min(100, Math.round(used * 100 / q)), "#2A86E6")}` : ""}
 ${sec(h(L.list))}
 ${R.completed.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${R.completed.map(t => `<tr><td ${D} style="${F}padding:11px 0;border-bottom:1px solid ${line};font-size:14px;color:#C3CEE2;text-align:${s}"><span style="color:#6F7FA0;font-size:11.5px;${nb}">${h(t.ref)}</span>&nbsp; ${h(t.title)}</td><td style="${F}padding:11px 0;border-bottom:1px solid ${line};font-size:12.5px;color:${t.on_time ? "#3DDC97" : "#F0B43C"};text-align:${e};white-space:nowrap">● ${h(dt(t.completed_at))}</td></tr>`).join("")}</table>`
   : `<div ${D} style="${F}font-size:13px;color:#6F7FA0;padding:10px 0;text-align:${s}">${h(L.none)}</div>`}
 ${R.invoices.length ? sec(h(L.inv)) + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${R.invoices.map(x => `<tr><td ${D} style="${F}padding:10px 0;border-bottom:1px solid ${line};font-size:13.5px;color:#C3CEE2;text-align:${s}"><span style="${nb}">${h(x.no)}</span>${x.title ? " · " + h(x.title) : ""}</td><td style="${F}padding:10px 0;border-bottom:1px solid ${line};font-size:13.5px;color:#EEF2F6;text-align:${e};white-space:nowrap"><span style="${nb}">${fmt(x.total, x.currency)}</span> · ${h(S[x.state] || x.state)}</td></tr>`).join("")}</table>` : ""}
 ${Object.keys(R.paid).length ? `<div ${D} style="${F}font-size:13px;color:#AEBBD2;padding:10px 0 0;text-align:${s}">${h(L.paid)}: <b style="color:#fff;${nb}">${Object.keys(R.paid).map(c => fmt(R.paid[c], c)).join(" · ")}</b></div>` : ""}
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px"><tr><td align="center" bgcolor="#2A86E6" style="border-radius:999px;background:#2A86E6;background-image:linear-gradient(180deg,#2A86E6,#1C45E6);border:1px solid #9FB6D6">
  <a href="${link}" style="display:block;padding:15px 20px;${F}font-size:15px;font-weight:700;line-height:1;color:#FFFFFF;text-decoration:none;border-radius:999px">${en ? "Open the report in my workspace" : "افتح التقرير في مساحة العمل"}</a></td></tr></table>
 <p ${D} style="${F}margin:16px 0 0;font-size:12px;line-height:1.75;color:#6F7FA0;text-align:${s}">${h(L.foot)}</p>
</td></tr></table>`;
}
export function reportPage(R, cl, lang){ return `<!doctype html><html lang="${lang === "en" ? "en" : "ar"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(R.project.name)} · ${R.month}</title>
<style>@page{size:A5;margin:9mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}html,body{margin:0;background:transparent}@media print{html,body{background:#fff}table{max-width:none!important;border:0!important}}</style></head><body>${reportHTML(R, cl, lang).replace(SITE + "/assets/img/", "/assets/img/")}</body></html>`; }
export const prevMonth = () => { const x = new Date(); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() - 1); return x.toISOString().slice(0, 7); };
// ---- periodic client reports (19 Nov): what we did since the last report, on the client's rhythm (every N days, on a weekday),
// for all their projects or the chosen ones; "ask" waits in Today for the studio's word, "auto" goes on its own ----
export const RINC = { done: 1, nums: 1, waiting: 1, next: 1, money: 0 };
export function rcfgOf(row, email){ let pj = "all", inc = {}; try { pj = JSON.parse(row && row.projects || '"all"'); } catch {} try { inc = JSON.parse(row && row.inc || "{}"); } catch {}
  return { email, every: row ? row.every : 0, dow: row ? row.dow : 1, mode: row && row.mode === "auto" ? "auto" : "ask", projects: pj, inc: { ...RINC, ...inc }, last_to: row ? row.last_to : null, started: row ? row.started : null }; }
export const dAdd = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export function rNext(c){ if (!c.every) return null; const base = c.last_to || (c.started ? dAdd(c.started, -1) : null); if (!base) return null;
  const t = dAdd(base, c.every); let d = t;   // the chosen weekday nearest the target (within three days either way)
  for (const k of [0, -1, 1, -2, 2, -3, 3]) { const x = dAdd(t, k); if (new Date(x + "T12:00:00Z").getUTCDay() === c.dow) { d = x; break; } }
  if (d <= base) d = dAdd(d, 7);
  return { date: d, from: dAdd(base, 1), to: dAdd(d, -1) }; }
export function rPeriod(R, en){ const f = d => new Date(d + "T12:00:00Z").toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { day: "numeric", month: "long" });
  return en ? f(R.from) + " to " + f(R.to) : "من " + f(R.from) + " إلى " + f(R.to); }
async function periodReport(D, email, from, to, c){
  const all = (await D.prepare("SELECT id, name, type, status, single FROM projects WHERE client_email=? AND status!='archived' ORDER BY created_at").bind(email).all()).results;
  const want = c.projects === "all" ? all : all.filter(p => (c.projects || []).includes(p.id)), ids = want.map(p => p.id), pn = Object.fromEntries(want.map(p => [p.id, p]));
  const R = { from, to, every: c.every, inc: c.inc, nums: { done: 0, versions: 0, ontime: null }, projects: [], next: [], money: null };
  if (!ids.length) return R;
  const IN = "(" + ids.map(() => "?").join(",") + ")", inR = d => d && String(d).slice(0, 10) >= from && String(d).slice(0, 10) <= to;
  const tasks = (await D.prepare(`SELECT id, ref, title, project_id, status, confirmed_date, completed_at FROM tasks WHERE project_id IN ${IN}`).bind(...ids).all()).results;
  const dls = (await D.prepare(`SELECT task_id, label, version, created_at FROM deliverables WHERE project_id IN ${IN}`).bind(...ids).all()).results;
  const done = tasks.filter(t => t.status === "completed" && inR(t.completed_at)), dated = done.filter(t => t.confirmed_date);
  R.nums = { done: done.length, versions: dls.filter(x => inR(x.created_at)).length, ontime: dated.length ? Math.round(dated.filter(t => String(t.completed_at).slice(0, 10) <= t.confirmed_date).length * 100 / dated.length) : null };
  const last = {}; for (const x of dls) if (!last[x.task_id] || x.version > last[x.task_id].version) last[x.task_id] = x;
  R.projects = want.map(p => ({ name: p.name, type: p.type, status: p.status, single: p.single ? 1 : 0,
    done: done.filter(t => t.project_id === p.id).map(t => ({ title: t.title, date: String(t.completed_at).slice(0, 10) })),
    waiting: tasks.filter(t => t.project_id === p.id && ["feedback","final"].includes(t.status)).map(t => ({ title: t.title, label: (last[t.id] || {}).label || "" })) })).filter(p => p.done.length || p.waiting.length);
  const horizon = dAdd(to, c.every || 14);
  R.next = tasks.filter(t => !["completed","rejected","cancelled"].includes(t.status) && t.confirmed_date && t.confirmed_date > to && t.confirmed_date <= horizon)
    .sort((a, b) => a.confirmed_date < b.confirmed_date ? -1 : 1).slice(0, 12).map(t => ({ title: t.title, project: pn[t.project_id].name, date: t.confirmed_date }));
  if (c.inc.money) { const inv = (await D.prepare("SELECT no, total, currency, payments, issue_date FROM invoices WHERE client_email=? AND sent_at IS NOT NULL").bind(email).all()).results.map(x => parseI(x));
    const paid = {}; inv.forEach(x => x.payments.forEach(y => { if (inR(y.date || y.at)) paid[x.currency] = money((paid[x.currency] || 0) + y.amount); }));
    const cr = await creditOf(D, email); R.money = { issued: inv.filter(x => inR(x.issue_date)).map(x => ({ no: x.no, total: fmt(x.total, x.currency) })), paid: Object.keys(paid).map(k => fmt(paid[k], k)), credit: cr > 0 ? fmt(cr, "$") : "" }; }
  // the client's package in the month the report ends in: what was used of each unit (with the carried units)
  const ag = await agreementOf(D, email);
  if (ag && ag.terms.mode === "package") { const m = /^\d{4}-\d{2}-\d{2}$/.test(ag.terms.start || "") && ag.terms.start <= to ? ag.terms.start : to.slice(0, 7), use = (await usageOf(D, email, m)).used, cy = carryOf(ag, m);
    R.pkg = { month: m, units: ag.terms.units.filter(u => u.inc).map(u => ({ name: u.name, used: use[u.id] || 0, have: u.inc + (+cy[u.id] || 0) })) }; }
  return R;
}
const RTYPE = { ar: { program: "برنامج", design: "تصاميم", monthly: "تعاون شهري", campaign: "حملة", once: "مشروع لمرة واحدة" }, en: { program: "Program", design: "Design", monthly: "Monthly", campaign: "Campaign", once: "One-off" } };
// the report inside the e-mail (dark, the site's template)
// ---- the period report as a reel: each program a film strip, each episode a frame; designs and one-off works as tiles ----
const REEL_STRIP = t => !["design","once"].includes(t);
const reelNo = (title, i) => { const m = /(\d{1,3})\s*$/.exec(String(title || "")); return String(m ? +m[1] : i + 1).padStart(2, "0"); };
const reelD = d => d ? new Date(String(d).slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" }).toUpperCase() : "";
const reelPer = R => { const f = d => new Date(d + "T12:00:00Z"), A = f(R.from), Z = f(R.to), o = { day: "numeric", month: "short" };
  return (A.toLocaleDateString("en-GB", o) + (A.getUTCFullYear() !== Z.getUTCFullYear() ? " " + A.getUTCFullYear() : "") + " — " + Z.toLocaleDateString("en-GB", o) + " " + Z.getUTCFullYear()).toUpperCase(); };
// what each project shows: its finished work (oldest first) and what waits for the client
function reelProjects(R, I){ return R.projects.map(p => ({ ...p, items: [].concat(I.done ? p.done.slice().sort((x, y) => x.date < y.date ? -1 : 1).map(t => ({ title: t.title, date: t.date })) : [], I.waiting ? p.waiting.map(t => ({ title: t.title, label: t.label, wait: 1 })) : []) })).filter(p => p.items.length); }
const reelCount = (n, en) => en ? n + (n === 1 ? " work" : " works") : n === 1 ? "عمل واحد" : n === 2 ? "عملان" : n <= 10 ? n + " أعمال" : n + " عملاً";

// the report inside the e-mail: the same reel, in what e-mail programs can draw
export function periodCard(R, lang, note){ const en = lang === "en", rtl = !en, s = rtl ? "right" : "left", e = rtl ? "left" : "right", I = R.inc || RINC, D = `dir="${rtl ? "rtl" : "ltr"}"`;
  const F = rtl ? "font-family:'Segoe UI',Tahoma,'Geeza Pro',Arial,sans-serif;" : "font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;", N = "font-family:Oswald,'Arial Narrow',Arial,sans-serif;";
  const sec = (t, sub) => `<div ${D} style="${F}margin:30px 0 12px;text-align:${s}"><span style="font-size:16px;font-weight:700;color:#fff">${t}</span>${sub ? `<span style="font-size:12px;color:#6F7FA0;margin-${s}:8px">${sub}</span>` : ""}</div>`;
  let b = `<table role="presentation" ${D} width="100%" cellpadding="0" cellspacing="0" bgcolor="#12298E" style="background-color:#12298E;background-image:radial-gradient(120% 130% at ${rtl ? "100%" : "0%"} 0%,#1C45E6 0%,#12298E 32%,#0A1033 70%,#04061A 100%);border-radius:22px;border-collapse:separate"><tr><td style="padding:26px 22px 22px;text-align:${s}">
<div style="${N}font-size:10.5px;letter-spacing:.32em;color:#9FDCFF">PERIOD REPORT</div>
<div style="${N}margin:18px 0 0;font-size:26px;font-weight:300;letter-spacing:.06em;color:#fff;direction:ltr;text-align:${s}">${h(reelPer(R))}</div>
${I.nums ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;border-top:1px solid #2B3C8F"><tr>${[[R.nums.done, en ? "Works completed" : "عملاً اكتمل"], [R.nums.versions, en ? "Versions delivered" : "نسخة سُلّمت"], [R.nums.ontime === null ? "—" : R.nums.ontime + "%", en ? "On time" : "في موعده"]].map(x => `<td width="33%" style="padding-top:14px;vertical-align:top;text-align:${s}"><div style="${N}font-size:34px;font-weight:200;line-height:1;color:#fff;direction:ltr;text-align:${s}">${x[0]}</div><div style="${F}font-size:12px;color:#AEBBD2;margin-top:4px">${x[1]}</div></td>`).join("")}</tr></table>` : ""}
</td></tr></table>`;
  if (note) b += `<p ${D} style="${F}margin:18px 0 0;padding:14px 16px;border-radius:14px;background:#0E1A5C;color:#DCE3F0;font-size:14px;line-height:1.8;text-align:${s}">${h(note).replace(/\n/g, "<br>")}</p>`;
  const P = reelProjects(R, I);
  if (P.length) b += sec(en ? "The work, by program" : "الأعمال حسب البرنامج") + P.map(p => {
    const head = `<div ${D} style="${F}margin:16px 0 8px;text-align:${s}"><b style="font-size:15px;color:#fff">${h(p.name)}</b> <span style="font-size:11.5px;color:${p.status === "completed" ? "#6EE7B0" : "#3FE0E8"}">${h((RTYPE[en ? "en" : "ar"][p.type] || "") + (p.status === "completed" ? (en ? " · completed" : " · اكتمل") : ""))}</span></div>`;
    if (REEL_STRIP(p.type) && !p.single) return head + `<div ${D} style="background:#070b26;border-radius:14px;padding:10px 8px;text-align:${s};font-size:0">` + p.items.map((t, i) => `<div style="display:inline-block;width:96px;margin:4px;vertical-align:top;border-radius:8px;padding:9px;background:${t.wait ? "#2a2310" : "#12298E"};background-image:linear-gradient(160deg,${t.wait ? "#3a2b0c,#1a1430 60%,#0A1033" : "#1C45E6,#12298E 45%,#0A1033"});border:1px solid ${t.wait ? "#5c4a20" : "#2B3C8F"};text-align:${s}"><div style="${N}font-size:28px;font-weight:200;line-height:1;color:#fff;direction:ltr;text-align:${s}">${reelNo(t.title, i)}</div><div style="${F}font-size:12px;font-weight:600;color:#fff;margin-top:14px;line-height:1.4">${h(t.title)}</div><div style="${N}font-size:10.5px;letter-spacing:.06em;color:${t.wait ? "#F5C26B" : "#9FDCFF"};margin-top:4px">${t.wait ? h((t.label ? t.label + " · " : "") + (en ? "awaiting you" : "بانتظارك")) : reelD(t.date)}</div></div>`).join("") + `</div>`;
    return head + `<div style="font-size:0">` + p.items.map(t => `<div style="display:inline-block;box-sizing:border-box;width:47%;margin:0 0 6px 0;margin-${e}:3%;vertical-align:top;border:1px solid #1B2556;border-radius:10px;padding:9px 11px;background:#070b26;text-align:${s}"><div style="${F}font-size:13px;color:#fff">${h(t.title)}</div><div style="${N}font-size:10.5px;letter-spacing:.06em;color:${t.wait ? "#F5C26B" : "#6F7FA0"}">${t.wait ? (en ? "AWAITING YOU" : "بانتظارك") : reelD(t.date)}</div></div>`).join("") + `</div>`; }).join("");
  else if (I.done) b += `<p ${D} style="${F}margin:22px 0 0;color:#8E9BB8;text-align:${s}">${en ? "A quiet stretch: nothing was completed in this period." : "فترة هادئة: لم يكتمل عمل في هذه الفترة."}</p>`;
  if (I.nums && R.pkg && R.pkg.units.length) b += sec((en ? "Your package · " : "باقتك · ") + h(cycleLabel(R.pkg.month, en))) + `<table role="presentation" ${D} width="100%" cellpadding="0" cellspacing="0">` + R.pkg.units.map(u => { const pc = Math.min(100, Math.round(u.used * 100 / Math.max(1, u.have)));
    return `<tr><td style="${F}padding:7px 0;width:80px;font-size:13.5px;color:#C3CEE2;text-align:${s}">${h(u.name)}</td><td style="padding:7px 10px"><div style="height:10px;border-radius:5px;background:#141c48"><div style="height:10px;width:${pc}%;border-radius:5px;background:${u.used > u.have ? "#F5C26B" : "#3FE0E8"};background-image:linear-gradient(90deg,#3FE0E8,#2E62FF)"></div></div></td><td style="${N}padding:7px 0;width:60px;font-size:13px;color:#AEBBD2;text-align:${e};direction:ltr">${u.used} / ${u.have}</td></tr>`; }).join("") + `</table>`;
  if (I.next && R.next.length) b += sec(en ? "Coming next" : "القادم", en ? "confirmed delivery dates" : "مواعيد التسليم المؤكدة") + `<table role="presentation" ${D} width="100%" cellpadding="0" cellspacing="0">` + R.next.map(t => `<tr><td style="${N}padding:8px 0;width:74px;font-size:13px;letter-spacing:.06em;color:#3FE0E8;text-align:${s};vertical-align:top">${reelD(t.date)}</td><td style="${F}padding:8px 0;border-bottom:1px solid #1B2556;font-size:13.5px;color:#fff;text-align:${s}">${h(t.title)} <span style="color:#6F7FA0;font-size:12px">${h(t.project)}</span></td></tr>`).join("") + `</table>`;
  if (R.money && (R.money.issued.length || R.money.paid.length || R.money.credit)) b += sec(en ? "Invoices and payments" : "الفواتير والمدفوعات") + `<table role="presentation" ${D} width="100%" cellpadding="0" cellspacing="0"><tr>` +
    [R.money.paid.length ? [R.money.paid.join(" · "), en ? "Payments received in the period" : "دفعات وصلت في الفترة"] : null, R.money.issued.length ? [String(R.money.issued.length), (en ? "Invoices issued · " : "فواتير صدرت · ") + R.money.issued.map(x => x.no).join("، ")] : null, R.money.credit ? [R.money.credit, en ? "Your prepaid credit" : "رصيدك المقدّم"] : null].filter(Boolean)
      .map(x => `<td style="padding:4px;vertical-align:top"><div style="border:1px solid #1B2556;border-radius:12px;padding:12px;text-align:${s}"><div style="${N}font-size:22px;font-weight:300;color:#fff;direction:ltr;text-align:${s}">${h(x[0])}</div><div style="${F}font-size:12px;color:#AEBBD2">${h(x[1])}</div></div></td>`).join("") + `</tr></table>`;
  return b;
}
// the report page (the workspace view and its PDF): the reel, full size
export function periodPage(R, cl, lang, note){ const en = lang === "en", I = R.inc || RINC, dir = en ? "ltr" : "rtl", P = reelProjects(R, I);
  const fr = (t, i) => `<div class="fr${t.wait ? " wait" : ""}"><span class="n">${reelNo(t.title, i)}</span><span class="t">${h(t.title)}</span><span class="d">${t.wait ? h((t.label ? t.label + " · " : "") + (en ? "awaiting your notes" : "بانتظار ملاحظاتك")) : reelD(t.date)}</span></div>`;
  const tile = t => `<div class="tile${t.wait ? " wait" : ""}"><b>${h(t.title)}</b><small>${t.wait ? (en ? "AWAITING YOU" : "بانتظارك") : reelD(t.date)}</small></div>`;
  const tag = p => `<span class="chip${p.status === "completed" ? " done" : ""}">${h((p.single ? "" : RTYPE[en ? "en" : "ar"][p.type] || "") + (p.status === "completed" ? (en ? " · completed" : " · اكتمل") : ""))}</span>`;
  const seg = u => { const n = Math.max(u.have, u.used); return n <= 30 ? `<div class="seg">${Array.from({ length: n }, (_, k) => `<i class="${k < u.used ? (k >= u.have ? "on over" : "on") : ""}"></i>`).join("")}</div>` : `<div class="bar"><i style="width:${Math.min(100, Math.round(u.used * 100 / Math.max(1, u.have)))}%"></i></div>`; };
  const money = R.money ? [R.money.paid.length ? [R.money.paid.join(" · "), en ? "Payments received in the period" : "دفعات وصلت في الفترة"] : null, R.money.issued.length ? [String(R.money.issued.length), (en ? "Invoices issued · " : "فواتير صدرت · ") + R.money.issued.map(x => x.no).join("، ")] : null, R.money.credit ? [R.money.credit, en ? "Your prepaid credit" : "رصيدك المقدّم"] : null].filter(Boolean) : [];
  return `<!doctype html><html lang="${en ? "en" : "ar"}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(rPeriod(R, en))}</title>
<style>@font-face{font-family:"EYEN Ammon";src:url(/assets/fonts/eyen-ammon-bold.woff2) format("woff2");font-weight:700}@font-face{font-family:"Hayyakum";src:url(/assets/fonts/hayyakum-regular.woff2) format("woff2");font-weight:400}@font-face{font-family:"Hayyakum";src:url(/assets/fonts/hayyakum-medium.woff2) format("woff2");font-weight:600}
@font-face{font-family:"Oswald";src:url(/assets/fonts/oswald-300.woff2) format("woff2");font-weight:200 300}@font-face{font-family:"Oswald";src:url(/assets/fonts/oswald-400.woff2) format("woff2");font-weight:400}@font-face{font-family:"Manrope";src:url(/assets/fonts/manrope-600.woff2) format("woff2");font-weight:600}@font-face{font-family:"Manrope";src:url(/assets/fonts/manrope-300.woff2) format("woff2");font-weight:300}
@page{size:A4;margin:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box;font-variant-ligatures:no-common-ligatures}
html,body{margin:0;background:#04061A;color:#EEF2F6;font:15px/1.75 "Hayyakum","Segoe UI",Tahoma,Arial,sans-serif}
.num,.n,.d,.v,.per,.tc b,.dt,.mb b,.lab,.end,.cnt{font-family:"Oswald","Arial Narrow",sans-serif}
.rep{max-width:860px;margin:0 auto;background:#04061A}
.cover{padding:36px 36px 30px;background:radial-gradient(120% 120% at ${en ? "0%" : "100%"} 0%,#1C45E6 0%,#12298E 30%,#0A1033 64%,#04061A 100%)}
.top{display:flex;justify-content:space-between;align-items:center}.wm{font-family:"Manrope",sans-serif;letter-spacing:.2em;font-size:13px;direction:ltr}.wm b{font-weight:600}.wm span{font-weight:300}
.lab{letter-spacing:.32em;font-size:11px;color:#3FE0E8}
h1{margin:44px 0 4px;font:700 clamp(30px,6vw,46px)/1.2 "EYEN Ammon","Hayyakum",sans-serif;text-wrap:balance}h1 em{font-style:normal;color:#3FE0E8}
.per{font-weight:300;font-size:15px;color:#C3CEE2;letter-spacing:.06em;direction:ltr;text-align:${en ? "left" : "right"}}
.tc{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;margin-top:28px;background:rgba(159,220,255,.18);border-radius:18px;overflow:hidden}
.tc div{background:rgba(4,6,26,.55);padding:16px 16px 14px}.tc b{display:block;font-weight:200;font-size:clamp(32px,7vw,50px);line-height:1;direction:ltr;text-align:${en ? "left" : "right"}}.tc span{font-size:12.5px;color:#AEBBD2}
.note{margin:0;padding:22px 36px;border-top:1px solid rgba(238,242,246,.09);background:linear-gradient(180deg,transparent,rgba(14,26,92,.35));color:#C3CEE2}
.sec{padding:28px 36px;border-top:1px solid rgba(238,242,246,.09);break-inside:avoid-page}
.sh{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:16px;flex-wrap:wrap}.sh h2{margin:0;font-size:19px;font-weight:600}.sh small{color:#6F7FA0;font-size:12.5px}
.prog{margin-bottom:22px;break-inside:avoid}.prog:last-child{margin-bottom:0}
.ph{display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap}.ph b{font-size:16px}
.chip{font-size:11.5px;padding:1px 10px;border-radius:999px;border:1px solid rgba(63,224,232,.35);color:#3FE0E8}.chip:empty{display:none}.chip.done{border-color:rgba(110,231,176,.35);color:#6EE7B0}
.cnt{margin-inline-start:auto;color:#6F7FA0;font-size:13px}
.strip{display:flex;flex-wrap:wrap;gap:8px;padding:14px 12px;border-radius:14px;background:#070b26;
  background-image:radial-gradient(circle,#02030f 3.2px,transparent 3.6px),radial-gradient(circle,#02030f 3.2px,transparent 3.6px);background-size:18px 8px;background-repeat:repeat-x;background-position:0 3px,0 calc(100% - 3px)}
.fr{width:118px;aspect-ratio:4/5;border-radius:8px;padding:10px;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(160deg,#1C45E6 0%,#12298E 45%,#0A1033 100%);border:1px solid rgba(159,220,255,.18)}
.fr .n{font-weight:200;font-size:40px;line-height:1;direction:ltr;text-align:${en ? "left" : "right"}}.fr .t{font-size:12.5px;font-weight:600;line-height:1.4}.fr .d{font-size:11px;color:#9FDCFF;letter-spacing:.08em}
.fr.wait{background:linear-gradient(160deg,#3a2b0c,#1a1430 60%,#0A1033);border-color:rgba(245,194,107,.35)}.fr.wait .d{color:#F5C26B;font-family:"Hayyakum",sans-serif;letter-spacing:0}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.tile{border:1px solid rgba(238,242,246,.09);border-radius:10px;padding:10px 12px;background:#070b26}.tile b{display:block;font-size:13px;font-weight:600}.tile small{font-family:"Oswald",sans-serif;color:#6F7FA0;font-size:11px;letter-spacing:.06em}.tile.wait small{color:#F5C26B;font-family:"Hayyakum",sans-serif}
.pk{display:grid;gap:14px}.pkr{display:grid;grid-template-columns:90px 1fr 70px;gap:12px;align-items:center;font-size:14px}
.seg{display:flex;gap:3px}.seg i{flex:1;height:12px;border-radius:3px;background:#141c48}.seg i.on{background:linear-gradient(90deg,#3FE0E8,#2E62FF)}.seg i.over{background:#F5C26B}
.bar{height:12px;border-radius:6px;background:#141c48;overflow:hidden}.bar i{display:block;height:100%;background:linear-gradient(90deg,#3FE0E8,#2E62FF)}
.v{direction:ltr;text-align:${en ? "right" : "left"};color:#AEBBD2}
.tl{border-inline-start:2px solid #1B2556;margin-inline-start:6px}.tli{position:relative;padding:4px 18px 14px;display:flex;gap:14px;align-items:baseline;flex-wrap:wrap}
.tli::before{content:"";position:absolute;inset-inline-start:-7px;top:11px;width:12px;height:12px;border-radius:50%;background:#04061A;border:2px solid #3FE0E8}
.tli .dt{color:#3FE0E8;letter-spacing:.06em;font-size:14px;min-width:70px}.tli small{color:#6F7FA0}
.money{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}.mb{border:1px solid rgba(238,242,246,.09);border-radius:14px;padding:14px}.mb b{display:block;font-weight:300;font-size:26px;direction:ltr;text-align:${en ? "left" : "right"}}.mb span{font-size:12.5px;color:#AEBBD2}
.quiet{color:#8E9BB8;margin:0}
.end{display:flex;justify-content:space-between;align-items:center;padding:18px 36px;border-top:1px solid rgba(238,242,246,.09);font-size:11px;letter-spacing:.24em;color:#6F7FA0;direction:ltr}
@media (max-width:560px){.cover,.sec,.note{padding-left:20px;padding-right:20px}.end{padding:16px 20px}.pkr{grid-template-columns:70px 1fr 56px}.fr{width:100px}}
</style></head><body><article class="rep">
<header class="cover"><div class="top"><span class="wm"><b>EYEBLINK</b> <span>STUDIO</span></span><span class="lab">PERIOD REPORT</span></div>
<h1>${en ? "What we did together" : "ما أنجزناه معاً"}${cl && cl.name ? `<br>${en ? "for " : "لـ"}<em>${h(cl.name)}</em>` : ""}</h1><div class="per">${h(reelPer(R))}</div>
${I.nums ? `<div class="tc"><div><b>${R.nums.done}</b><span>${en ? "Works completed" : "عملاً اكتمل"}</span></div><div><b>${R.nums.versions}</b><span>${en ? "Versions delivered" : "نسخة سُلّمت"}</span></div><div><b>${R.nums.ontime === null ? "—" : R.nums.ontime + "%"}</b><span>${en ? "On time" : "في موعده"}</span></div></div>` : ""}</header>
${note ? `<p class="note">${h(note).replace(/\n/g, "<br>")}</p>` : ""}
${P.length ? `<section class="sec"><div class="sh"><h2>${en ? "The work, by program" : "الأعمال حسب البرنامج"}</h2><small>${en ? "Each frame is a work finished in this period" : "كل كادر عمل اكتمل في هذه الفترة"}</small></div>` +
  P.map(p => `<div class="prog"><div class="ph"><b>${h(p.name)}</b>${tag(p)}<span class="cnt">${h(reelCount(p.items.length, en))}</span></div>` + (REEL_STRIP(p.type) && !p.single ? `<div class="strip">${p.items.map(fr).join("")}</div>` : `<div class="tiles">${p.items.map(tile).join("")}</div>`) + `</div>`).join("") + `</section>`
  : I.done ? `<section class="sec"><p class="quiet">${en ? "A quiet stretch: nothing was completed in this period." : "فترة هادئة: لم يكتمل عمل في هذه الفترة."}</p></section>` : ""}
${I.nums && R.pkg && R.pkg.units.length ? `<section class="sec"><div class="sh"><h2>${(en ? "Your package · " : "باقتك · ") + h(cycleLabel(R.pkg.month, en))}</h2><small>${en ? "What the month used of the package" : "ما استُخدم من الباقة الشهرية"}</small></div><div class="pk">` + R.pkg.units.map(u => `<div class="pkr"><span>${h(u.name)}</span>${seg(u)}<span class="v">${u.used} / ${u.have}</span></div>`).join("") + `</div></section>` : ""}
${I.next && R.next.length ? `<section class="sec"><div class="sh"><h2>${en ? "Coming next" : "القادم"}</h2><small>${en ? "Confirmed delivery dates" : "مواعيد التسليم المؤكدة"}</small></div><div class="tl">` + R.next.map(t => `<div class="tli"><span class="dt">${reelD(t.date)}</span><b>${h(t.title)}</b><small>${h(t.project)}</small></div>`).join("") + `</div></section>` : ""}
${money.length ? `<section class="sec"><div class="sh"><h2>${en ? "Invoices and payments" : "الفواتير والمدفوعات"}</h2></div><div class="money">` + money.map(x => `<div class="mb"><b>${h(x[0])}</b><span>${h(x[1])}</span></div>`).join("") + `</div></section>` : ""}
<footer class="end"><span>EYEBLINKSTUDIO.COM</span><span>END OF REEL</span></footer></article></body></html>`;
}
export async function reportArgs(env, D, row){ const u = await userOf(env, row.email), en = u && u.lang === "en", R = JSON.parse(row.data);
  return { t: { client_email: row.email, ref: "", title: rPeriod(R, en) }, extra: { preport: R, rid: row.id, name: rPeriod(R, en), hash: "#w/reports/" + row.id, studioNote: row.note || undefined } }; }
export async function makeReport(env, D, email, from, to, c){ const R = await periodReport(D, email, from, to, c), id = "r_" + randHex(6);
  await D.prepare("INSERT INTO client_reports (id, email, from_d, to_d, data, created_at) VALUES (?,?,?,?,?,?)").bind(id, email, from, to, JSON.stringify(R), now()).run();
  return D.prepare("SELECT * FROM client_reports WHERE id=?").bind(id).first(); }
