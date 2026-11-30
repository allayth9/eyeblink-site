// What a client does in their workspace: projects and tasks, answers to the studio (details asked for, a decision on a
// version, another date), the discussion and files, the brand library, and how they want to be told. One function
// per action; the table near the end names each the way the page sends it.
import { cleanMoment, momentText, json, randHex, SITE, later } from "../../shared.js";
import { PRIORITIES, cadenceOf, now, today, isDate, clip, cleanLinks, parse, parseD, cleanPoints, newRef, act, MINE, myProject, myTask, adminLink, brandOf, brandBrief, cleanBrief, quotaUse } from "../core.js";
import { unitOf, agreementOf, SINGLE, singlesOf } from "../agreement.js";
import { forwardToTeam, CATS, ESSENTIAL, CONSENT_V, normPhone, prefsOf, okEndpoint, pushSend, tgTok, tgConf, tgSend, toStudio } from "../notify.js";
import { addComment, addFile } from "../space.js";
async function projectNew({ ctx, env, d, u, D, at, who }) {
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
async function brand({ d, u, D, at }) {
  const hex = /^#[0-9a-f]{6}$/i;
  const colors = (Array.isArray(d.colors) ? d.colors : []).slice(0, 24).map(c => ({ name: clip(c && c.name, 40), hex: String(c && c.hex || "").trim().toUpperCase() })).filter(c => hex.test(c.hex));
  const fonts = (Array.isArray(d.fonts) ? d.fonts : []).slice(0, 12).map(f => ({ name: clip(f && f.name, 60), use: clip(f && f.use, 60) })).filter(f => f.name);
  await D.prepare("INSERT INTO brand_kits (email, colors, fonts, style, music, updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET colors=excluded.colors, fonts=excluded.fonts, style=excluded.style, music=excluded.music, updated_at=excluded.updated_at")
    .bind(u.email, JSON.stringify(colors), JSON.stringify(fonts), clip(d.style, 1500), clip(d.music, 1500), at).run();
  return json({ ok: true, brand: await brandOf(D, u.email) });
}
async function brandDel({ env, d, u, D, at }) {
  const a = await D.prepare("SELECT * FROM brand_assets WHERE id=? AND email=? AND deleted_at IS NULL").bind(clip(d.id, 40), u.email).first(); if (!a) return json({ ok: false }, 404);
  await D.prepare("UPDATE brand_assets SET deleted_at=? WHERE id=?").bind(at, a.id).run();
  if (env.R2) await env.R2.delete(a.key).catch(() => {});
  return json({ ok: true });
}
async function extrasDecide({ ctx, env, d, u, D, at, who }) {
  const t = parse(await myTask(D, u.email, clip(d.task, 20))); if (!t || !t.extras || t.extras.state !== "pending") return json({ ok: false }, 404);
  const yes = d.decision === "accept"; t.extras.state = yes ? "accepted" : "declined"; t.extras.at = at;
  await D.prepare("UPDATE tasks SET extras=?, updated_at=? WHERE id=?").bind(JSON.stringify(t.extras), at, t.id).run();
  await act(D, { ...who, client_email: t.client_email, project_id: t.project_id, task_id: t.id, kind: "extras_decided", data: { ref: t.ref, accepted: yes } });
  toStudio(ctx, env, (yes ? "وافق العميل على الإضافة " : "طلب العميل الالتزام بالإطار المتفق عليه ") + t.ref + " — " + (u.name || u.email), t.title + "\n" + t.extras.items.map(x => x.name + ": " + x.amount).join("\n"));
  return json({ ok: true, state: t.extras.state });
}
async function tip({ d, u, D, at }) { if (!["welcome","player","brandgap"].includes(d.k)) return json({ ok: false }, 400);
  await D.prepare("INSERT OR IGNORE INTO client_tips (email, k, at) VALUES (?, ?, ?)").bind(u.email, d.k, at).run(); return json({ ok: true }); }
async function read({ d, u, D, at }) {
  if (d.all) await D.prepare("UPDATE notifications SET read_at=? WHERE recipient=? AND read_at IS NULL").bind(at, u.email).run();
  else for (const id of (Array.isArray(d.ids) ? d.ids : []).slice(0, 100).map(Number).filter(Number.isInteger))
    await D.prepare("UPDATE notifications SET read_at=? WHERE id=? AND recipient=? AND read_at IS NULL").bind(at, id, u.email).run();
  return json({ ok: true });
}
async function pushSub({ request, d, u, D, at }) {
  const s2 = d.sub || {}, k = s2.keys || {}; if (!okEndpoint(s2.endpoint) || !/^[\w-]{80,100}$/.test(k.p256dh || "") || !/^[\w-]{16,32}$/.test(k.auth || "")) return json({ ok: false, error: "sub" }, 400);
  const n = (await D.prepare("SELECT COUNT(*) AS n FROM push_subs WHERE email=?").bind(u.email).first()).n; if (n >= 10) await D.prepare("DELETE FROM push_subs WHERE id=(SELECT id FROM push_subs WHERE email=? ORDER BY id LIMIT 1)").bind(u.email).run();
  await D.prepare("INSERT INTO push_subs (email, endpoint, p256dh, auth, ua, created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET email=excluded.email, p256dh=excluded.p256dh, auth=excluded.auth")
    .bind(u.email, s2.endpoint, k.p256dh, k.auth, clip(request.headers.get("user-agent"), 160), at).run();
  return json({ ok: true });
}
async function pushUnsub({ d, u, D }) { await D.prepare("DELETE FROM push_subs WHERE email=? AND endpoint=?").bind(u.email, String(d.endpoint || "")).run(); return json({ ok: true }); }
async function testChannel({ env, d, u, D }) {
  const en = u.lang === "en", body = en ? "Notifications are on. You'll hear from us here when something changes in your workspace." : "الإشعارات تعمل. ستصلك هنا تحديثات مساحة العمل أولاً بأول.", url = SITE + (en ? "/en" : "") + "/workspace#w/settings";
  if (d.action === "tgTest") { const l = await D.prepare("SELECT chat_id FROM tg_links WHERE email=?").bind(u.email).first(); if (!l) return json({ ok: false, error: "not linked" }, 409);
    const r = await tgSend(env, l.chat_id, "✦ Eyeblink Studio\n\n" + body); return json({ ok: r.ok, error: r.error }); }
  const subs = (await D.prepare("SELECT * FROM push_subs WHERE email=?").bind(u.email).all()).results; if (!subs.length) return json({ ok: false, error: "no device" }, 409);
  let ok = 0; for (const sub of subs) if ((await pushSend(D, sub, { title: "Eyeblink Studio", body, url, tag: "test", lang: en ? "en" : "ar", dir: en ? "ltr" : "rtl" }).catch(() => ({}))).ok) ok++;
  return json({ ok: ok > 0, sent: ok });
}
async function tgLink({ env, u }) { const conf = await tgConf(env); if (!conf || !conf.bot || !tgTok(env)) return json({ ok: false, error: "tg off" }, 409);
  const code = randHex(12); await env.EB.put("tglink:" + code, u.email, { expirationTtl: 1800 });
  return json({ ok: true, url: "https://t.me/" + conf.bot + "?start=" + code }); }
async function tgUnlink({ u, D, who }) { const l = await D.prepare("SELECT chat_id FROM tg_links WHERE email=?").bind(u.email).first();
  if (l) { await D.prepare("DELETE FROM tg_links WHERE email=?").bind(u.email).run(); await act(D, { ...who, kind: "tg_unlinked", data: {} }); }
  return json({ ok: true }); }
async function prefs({ d, u, D, at, who }) {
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

async function newTasks({ ctx, env, d, u, D, at, who }) {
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
  return d.action === "task" ? json({ ok: true, ref: made[0].ref, over_quota: made[0].over }) : json({ ok: true, refs: made.map(m => m.ref), ids: made.map(m => m.id), project: p.id, over_quota: made.filter(m => m.over).length });
}
async function commentOnProject({ ctx, d, u, D }) {
  const p = await myProject(D, u.email, clip(d.project, 40)); if (!p) return json({ ok: false, error: "project" }, 404);
  return addComment(ctx, D, { scope: "project", project: p, author: u.email, author_name: u.name, body: d.body, links: d.links, client: true });
}
async function deleteComment({ d, u, D, at }) {
  const c = await D.prepare(`SELECT * FROM comments WHERE id=?2 AND deleted_at IS NULL AND author=?1 AND project_id IN ${MINE}`).bind(u.email, clip(d.id, 40)).first();
  if (!c) return json({ ok: false }, 404);
  await D.prepare("UPDATE comments SET deleted_at=? WHERE id=?").bind(at, c.id).run(); return json({ ok: true });
}
async function file({ ctx, d, u, D }) {
  const p = await myProject(D, u.email, clip(d.project, 40)); if (!p) return json({ ok: false, error: "project" }, 404);
  return addFile(ctx, D, { project: p, by: u.email, by_name: u.name, d });
}
async function deleteFile({ env, d, u, D, at, who }) {
  const f = await D.prepare(`SELECT * FROM files WHERE id=?2 AND deleted_at IS NULL AND added_by=?1 AND project_id IN ${MINE}`).bind(u.email, clip(d.id, 40)).first();
  if (!f) return json({ ok: false }, 404);
  await D.prepare("UPDATE files SET deleted_at=? WHERE id=?").bind(at, f.id).run();
  if (env.R2 && f.url.startsWith(SITE + "/api/up/")) await env.R2.delete(f.url.slice(SITE.length + 8)).catch(() => {});
  await act(D, { ...who, client_email: f.client_email, project_id: f.project_id, kind: "file_removed", data: { title: f.title } });
  return json({ ok: true });
}
// what a client does to one of their own tasks: the task is found first, among their own
const onTask = action => async c => {
  const { d, u, D, who } = c;
  const t = parse(await myTask(D, u.email, clip(d.task, 12))); if (!t) return json({ ok: false, error: "task" }, 404);
  const tw = { ...who, client_email: t.client_email, project_id: t.project_id, task_id: t.id };
  return action({ ...c, t, tw });
};
async function commentOnTask({ ctx, d, u, D, t }) { return addComment(ctx, D, { scope: "task", task: t, author: u.email, author_name: u.name, body: d.body, links: d.links, client: true }); }
async function decide({ ctx, env, d, u, D, at, t, tw }) {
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
async function reply({ ctx, env, d, u, D, at, t, tw }) {
  if (t.status !== "info") return json({ ok: false, error: "state" }, 409);
  const text = clip(d.text, 4000), links = cleanLinks(d.links); if (!text && !links.length) return json({ ok: false, error: "text" }, 400);
  await D.prepare("UPDATE tasks SET status='review', links=?, updated_at=? WHERE id=?").bind(JSON.stringify(t.links.concat(links).slice(0, 24)), at, t.id).run();
  await act(D, { ...tw, kind: "info_provided", data: { text, links } });
  await act(D, { ...tw, kind: "status", data: { from: "info", to: "review" } });
  toStudio(ctx, env, "ردّ العميل على طلب المعلومات " + t.ref, u.name + ": " + (text || "—") + "\n\n" + adminLink(t.ref));
  return json({ ok: true });
}
async function dateChange({ ctx, env, d, u, D, at, t, tw }) {
  if (!["accepted","progress","feedback","revision"].includes(t.status) || !t.confirmed_date) return json({ ok: false, error: "state" }, 409);
  if (t.change_request && t.change_request.status === "pending") return json({ ok: false, error: "pending" }, 409);
  const date = clip(d.date, 10); if (!isDate(date) || date < today()) return json({ ok: false, error: "date" }, 400);
  const mo = cleanMoment(d.date_at, d.date_tz), cr = { date, reason: clip(d.reason, 1500), at, status: "pending", ...(mo ? { date_at: mo.at, date_tz: mo.tz } : {}) };
  await D.prepare("UPDATE tasks SET change_request=?, updated_at=? WHERE id=?").bind(JSON.stringify(cr), at, t.id).run();
  await act(D, { ...tw, kind: "date_change_requested", data: { date, reason: cr.reason, current: t.confirmed_date } });
  toStudio(ctx, env, "طلب تغيير موعد " + t.ref, u.name + " يطلب تغيير الموعد إلى " + (mo ? momentText(mo.at, "Asia/Damascus") : date) + " بدلاً من " + t.confirmed_date + (cr.reason ? "\nالسبب: " + cr.reason : "") + "\n\n" + adminLink(t.ref));
  return json({ ok: true });
}
async function cancel({ ctx, env, u, D, at, t, tw }) {
  if (!["new","review","info"].includes(t.status)) return json({ ok: false, error: "state" }, 409);
  await D.prepare("UPDATE tasks SET status='cancelled', updated_at=? WHERE id=?").bind(at, t.id).run();
  await act(D, { ...tw, kind: "status", data: { from: t.status, to: "cancelled" } });
  toStudio(ctx, env, "العميل ألغى المهمة " + t.ref, u.name + " ألغى «" + t.title + "» قبل القبول.");
  return json({ ok: true });
}
// the actions a client can take, by the name the page sends
const ACTIONS = {
  projectNew, brand, brandDel, extrasDecide, tip, read, pushSub, pushUnsub, pushTest: testChannel, tgTest: testChannel, tgLink, tgUnlink, prefs,
  task: newTasks, tasks: newTasks, deleteComment, file, deleteFile,
  comment: c => c.d.scope === "project" ? commentOnProject(c) : onTask(commentOnTask)(c), decide: onTask(decide), reply: onTask(reply),
  dateChange: onTask(dateChange), cancel: onTask(cancel),
};
// an action nobody knows is answered the way a task's actions are: no such task, or a task and nothing to do with it
const unknown = onTask(() => json({ ok: false }, 400));
export async function clientPost({ ctx, request, env, d, u, D }) {
  const at = now(), who = { actor: u.email, actor_name: u.name, client_email: u.email };
  const action = typeof d.action === "string" && Object.hasOwn(ACTIONS, d.action) ? ACTIONS[d.action] : unknown;
  return action({ ctx, request, env, d, u, D, at, who });
}
