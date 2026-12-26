// What the studio does with projects and tasks: opening and editing them, review and status, dates, deliveries and the
// notes on a version, recurring tasks, and the project's own discussion and files. One function per action; the table
// at the end names each the way the panel sends it (studio/actions.js gathers the tables).
import { json, randHex, fmt, later, unlinkTeam } from "../../shared.js";
import { STATUSES, PRIORITIES, PTYPES, cadenceOf, today, isDate, clip, cleanLinks, parse, parseD, PT_ST, cleanPoints, isUrl, newRef, act, userOf } from "../core.js";
import { extraCost, agreementOf, outside, SINGLE, singlesOf } from "../agreement.js";
import { tellAdmin } from "../notify.js";
import { addComment, addFile } from "../space.js";
import { firstRun, runRecurring } from "../jobs.js";
import { isEmail, clientRow, ensureClients } from "../clients.js";
async function recurring({ d, D, at, studio }) {
  const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.project_id, 40)).first(); if (!p) return json({ ok: false, error: "project" }, 404);
  const title = clip(d.title, 120); if (!title) return json({ ok: false, error: "title" }, 400);
  const every = d.every === "week" ? "week" : "month", dow = Math.max(0, Math.min(6, parseInt(d.dow) || 0)), dom = Math.max(1, Math.min(28, parseInt(d.dom) || 1)), dueDays = Math.max(0, Math.min(90, parseInt(d.due_days) || 5));
  const f = [title, clip(d.type, 60), clip(d.description, 3000), every, every === "week" ? dow : null, every === "month" ? dom : null, dueDays, d.active === false ? 0 : 1];
  if (d.id) {
    const r = await D.prepare("SELECT * FROM recurring WHERE id=?").bind(clip(d.id, 40)).first(); if (!r) return json({ ok: false }, 404);
    const nx = (r.every !== every || r.dow !== f[4] || r.dom !== f[5] || isDate(d.start)) ? firstRun(isDate(d.start) ? d.start : today(), every, dow, dom) : r.next_run;
    await D.prepare("UPDATE recurring SET title=?, type=?, description=?, every=?, dow=?, dom=?, due_days=?, active=?, next_run=?, updated_at=? WHERE id=?").bind(...f, nx, at, r.id).run();
    return json({ ok: true, id: r.id, next_run: nx });
  }
  const id = "r_" + randHex(6), nx = firstRun(d.start, every, dow, dom);
  await D.prepare("INSERT INTO recurring (id, project_id, client_email, title, type, description, every, dow, dom, due_days, active, next_run, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id, p.id, p.client_email, ...f, nx, at, at).run();
  await act(D, { ...studio, client_email: p.client_email, project_id: p.id, kind: "recurring_added", data: { title, every } });
  return json({ ok: true, id, next_run: nx });
}
async function recurringDelete({ d, D }) { await D.prepare("DELETE FROM recurring WHERE id=?").bind(clip(d.id, 40)).run(); return json({ ok: true }); }
async function recurringRun({ ctx, d, env, D }) { const r = await D.prepare("SELECT * FROM recurring WHERE id=?").bind(clip(d.id, 40)).first(); if (!r) return json({ ok: false }, 404);
  const ref = await runRecurring(ctx, env, D, r, today()); if (!ref) return json({ ok: false, error: "project closed" }, 409); return json({ ok: true, ref }); }
async function project({ ctx, d, env, D, at, studio }) {
  const email = clip(d.client_email, 254).toLowerCase(), u = await userOf(env, email), cr = await clientRow(D, email);
  if (!u && !(cr && cr.status !== "archived")) return json({ ok: false, error: "no account" }, 404);
  if (u && u.role !== "client") return json({ ok: false, error: "not client" }, 409);
  if (!cr) await ensureClients(D, [{ email, name: u.name }]);
  const name = clip(d.name, 140); if (!name) return json({ ok: false, error: "name" }, 400);
  const f = { name, description: clip(d.description, 4000), type: PTYPES.includes(d.type) ? d.type : "custom", status: ["active","paused","completed","archived"].includes(d.status) ? d.status : "active",
    services: JSON.stringify((Array.isArray(d.services) ? d.services : []).slice(0, 12).map(s => clip(s, 60)).filter(Boolean)),
    start_date: isDate(d.start_date) ? d.start_date : null, end_date: isDate(d.end_date) ? d.end_date : null, quota: Number.isFinite(+d.quota) && +d.quota > 0 ? Math.min(999, Math.round(+d.quota)) : null,
    drive_url: isUrl(clip(d.drive_url, 600)) ? clip(d.drive_url, 600) : null, auto_report: d.auto_report ? 1 : 0 };
  if (d.id) {
    const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.id, 40)).first(); if (!p) return json({ ok: false }, 404);
    await D.prepare("UPDATE projects SET client_email=?, name=?, description=?, type=?, status=?, services=?, start_date=?, end_date=?, quota=?, drive_url=?, auto_report=?, updated_at=? WHERE id=?")
      .bind(email, f.name, f.description, f.type, f.status, f.services, f.start_date, f.end_date, f.quota, f.drive_url, f.auto_report, at, p.id).run();
    await D.prepare("UPDATE projects SET cadence=? WHERE id=?").bind(cadenceOf(f.type, d.cadence), p.id).run();
    if (d.in_pkg !== undefined) await D.prepare("UPDATE projects SET in_pkg=? WHERE id=?").bind(d.in_pkg ? 1 : 0, p.id).run();
    await act(D, { ...studio, client_email: email, project_id: p.id, kind: "project_updated", data: { name: f.name, status: f.status } });
    return json({ ok: true, id: p.id });
  }
  const id = "p_" + randHex(6);
  await D.prepare("INSERT INTO projects (id, client_email, name, description, type, status, services, start_date, end_date, quota, drive_url, auto_report, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(id, email, f.name, f.description, f.type, f.status, f.services, f.start_date, f.end_date, f.quota, f.drive_url, f.auto_report, at, at).run();
  await D.prepare("UPDATE projects SET cadence=? WHERE id=?").bind(cadenceOf(f.type, d.cadence), id).run();
  if (d.in_pkg !== undefined) await D.prepare("UPDATE projects SET in_pkg=? WHERE id=?").bind(d.in_pkg ? 1 : 0, id).run();
  await act(D, { ...studio, client_email: email, project_id: id, kind: "project_created", data: { name: f.name } });
  later(ctx, tellAdmin(ctx, env, { client_email: email }, "project", { id, name: f.name }));
  return json({ ok: true, id });
}
// a task's name, or the name of one delivered version (empty: the version shows the task's name again)
async function taskRename({ d, D, at }) { const title = clip(String(d.title || "").trim(), 140);
  if (d.deliverable) { const r = await D.prepare("UPDATE deliverables SET title=? WHERE id=?").bind(title, clip(d.deliverable, 40)).run(); return json({ ok: !!r.meta.changes }, r.meta.changes ? 200 : 404); }
  if (!title) return json({ ok: false, error: "title" }, 400);
  const r = await D.prepare("UPDATE tasks SET title=?, updated_at=? WHERE ref=?").bind(title, at, clip(d.task, 20)).run(); return json({ ok: !!r.meta.changes }, r.meta.changes ? 200 : 404); }
// a task filed under the wrong project: move it (with its deliveries and its files) to another project of the same client, or to a new one named here
async function taskMove({ d, D, at }) { const t = await D.prepare("SELECT id, client_email, project_id FROM tasks WHERE ref=?").bind(clip(d.task, 20)).first(); if (!t) return json({ ok: false, error: "task" }, 404);
  let pid = clip(d.project, 40);
  if (d.newName !== undefined) { const name = clip(String(d.newName || "").trim(), 140); if (!name) return json({ ok: false, error: "name" }, 400);
    const src = (await D.prepare("SELECT type, in_pkg, single FROM projects WHERE id=?").bind(t.project_id).first()) || {};
    pid = "p_" + randHex(6); await D.prepare("INSERT INTO projects (id, client_email, name, type, status, in_pkg, created_at, updated_at) VALUES (?,?,?,?,'active',?,?,?)")
      .bind(pid, t.client_email, name, src.single ? "custom" : (src.type || "custom"), src.in_pkg === 0 ? 0 : 1, at, at).run(); }
  else if (!(await D.prepare("SELECT 1 FROM projects WHERE id=? AND client_email=?").bind(pid, t.client_email).first())) return json({ ok: false, error: "project" }, 404);
  await D.batch([D.prepare("UPDATE tasks SET project_id=?, updated_at=? WHERE id=?").bind(pid, at, t.id), D.prepare("UPDATE deliverables SET project_id=? WHERE task_id=?").bind(pid, t.id), D.prepare("UPDATE files SET project_id=? WHERE task_id=?").bind(pid, t.id)]);
  return json({ ok: true, project: pid }); }
async function priceTask({ ctx, d, env, D, at, studio }) {
  const t = parse(await D.prepare("SELECT * FROM tasks WHERE ref=?").bind(clip(d.task, 20)).first()); if (!t) return json({ ok: false, error: "task" }, 404);
  const p = await D.prepare("SELECT in_pkg FROM projects WHERE id=?").bind(t.project_id).first(), ag = p && p.in_pkg !== 0 ? await agreementOf(D, t.client_email) : null, terms = ag && ag.terms;
  if (!terms) return json({ ok: false, error: "terms" }, 409);
  if (d.action === "taskUnit") { const un = terms.units.find(x => x.id === d.unit) || null;
    await D.prepare("UPDATE tasks SET unit=?, type=COALESCE(?, type), updated_at=? WHERE id=?").bind(un && !outside(terms, un) ? un.id : null, un ? un.name : null, at, t.id).run(); return json({ ok: true }); }
  if (t.extras && t.extras.state === "accepted") return json({ ok: false, error: "accepted" }, 409);   // the client already approved these: leave them be
  const un = terms.units.find(x => x.id === t.unit) || null, sec = Math.max(0, Math.min(36000, Math.round(+d.sec || 0)));
  const items = (Array.isArray(d.items) ? d.items : []).map(id => terms.extras.find(x => x.id === id)).filter(Boolean)
    .map(x => ({ id: x.id, name: x.name, ...extraCost(x, un, sec), ...(x.kind === "dur" ? { max: x.max } : {}) })).filter(x => x.amount > 0);
  const ex = items.length ? { items, cur: terms.cur, state: "pending", at } : null;
  await D.prepare("UPDATE tasks SET extras=?, updated_at=? WHERE id=?").bind(ex ? JSON.stringify(ex) : null, at, t.id).run();
  await act(D, { ...studio, client_email: t.client_email, project_id: t.project_id, task_id: t.id, kind: "extras_set", data: { ref: t.ref, total: items.reduce((a, x) => a + x.amount, 0) } });
  if (ex) later(ctx, tellAdmin(ctx, env, { client_email: t.client_email, ref: t.ref, title: t.title }, "extras",
    { note: items.map(x => x.name + (x.detail ? " (" + x.detail + ")" : "") + " · " + fmt(x.amount, terms.cur)).join("، ") }));
  return json({ ok: true, extras: ex });
}
async function studioTask({ ctx, d, env, D, at, studio }) {
  const p = d.project === SINGLE ? (isEmail(clip(d.client_email, 254).toLowerCase()) ? await singlesOf(D, clip(d.client_email, 254)) : null)
    : await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.project, 40)).first(); if (!p) return json({ ok: false, error: "project" }, 404);
  const title = clip(d.title, 140); if (!title) return json({ ok: false, error: "title" }, 400);
  const cd = clip(d.confirmed_date, 10); if (cd && !isDate(cd)) return json({ ok: false, error: "date" }, 400);
  // work already finished (before the client joined the workspace, or done off the platform): recorded as completed on its day,
  // so the reports count it in its period; the client is not notified about it
  const dd = d.done ? clip(d.done_date, 10) : ""; if (d.done && (!isDate(dd) || dd > today())) return json({ ok: false, error: "date" }, 400);
  const pr = PRIORITIES.includes(d.priority) ? d.priority : "normal", st = d.done ? "completed" : cd ? "accepted" : "review", born = d.done ? dd + "T12:00:00.000Z" : at;
  // several at once (4 posters, 3 episodes…): each its own task, named one by one or numbered after the title; with the unit of the client's package
  const n = Math.max(1, Math.min(30, Math.round(+d.count || 1))), names = Array.isArray(d.names) ? d.names.map(x => clip(x, 140)) : [];
  const ag = p.in_pkg !== 0 && d.unit ? await agreementOf(D, p.client_email) : null, un = ag && ag.terms.units.find(u => u.id === d.unit) || null;
  const refs = [];
  for (let i = 0; i < n; i++) {
    const id = "t_" + randHex(8), ref = await newRef(D), tt = names[i] || (n > 1 ? title + " " + (i + 1) : title);
    await D.prepare(`INSERT INTO tasks (id, ref, project_id, client_email, title, type, description, priority, confirmed_date, status, assignee, created_by, created_at, updated_at, completed_at, unit) VALUES (?,?,?,?,?,?,?,?,?,?,?,'studio',?,?,?,?)`)
      .bind(id, ref, p.id, p.client_email, tt, un ? un.name : clip(d.type, 60), clip(d.description, 4000), pr, cd || null, st, clip(d.assignee, 80) || null, born, born, d.done ? born : null, un && !outside(ag.terms, un) ? un.id : null).run();
    await act(D, { ...studio, client_email: p.client_email, project_id: p.id, task_id: id, kind: "task_created", data: { ref, title: tt, by_studio: true, confirmed_date: cd || null, priority: pr, done_before: d.done ? dd : undefined } });
    refs.push(ref);
  }
  await D.prepare("UPDATE projects SET updated_at=? WHERE id=?").bind(at, p.id).run();
  // one message to the client, even for several tasks
  const all = Array.from({ length: n }, (_, i) => names[i] || (n > 1 ? title + " " + (i + 1) : title));
  if (!d.done) later(ctx, tellAdmin(ctx, env, { client_email: p.client_email, ref: refs[0], title: n > 1 ? all.slice(0, 4).join("، ") + (n > 4 ? "…" : "") : title, confirmed_date: cd || null, status: st }, "added", { count: n }));
  return json({ ok: true, ref: refs[0], refs });
}
async function reviewPoint({ d, D, at, studio }) {
  const dl = parseD(await D.prepare("SELECT * FROM deliverables WHERE id=?").bind(clip(d.deliverable, 40)).first() || {}); if (!dl.id) return json({ ok: false }, 404);
  const aw = { ...studio, client_email: dl.client_email, project_id: dl.project_id, task_id: dl.task_id };
  if (d.action === "pointAdd") {
    const p = cleanPoints([{ t: d.t, text: d.text, kind: d.kind }])[0]; if (!p) return json({ ok: false, error: "text" }, 400);
    p.by = "studio"; p.at = at; if (d.internal) p.internal = true; dl.points.push(p);
    await D.prepare("UPDATE deliverables SET points=? WHERE id=?").bind(JSON.stringify(dl.points), dl.id).run();
    await act(D, { ...aw, kind: "point_added", data: { label: dl.label, t: p.t || undefined, internal: !!p.internal, kind: p.kind } });
    return json({ ok: true, points: dl.points });
  }
  const i = +d.index, p = dl.points[i]; if (!p) return json({ ok: false }, 404);
  const st = PT_ST.includes(d.status) ? d.status : d.done !== undefined ? (d.done ? "resolved" : "open") : null; if (!st) return json({ ok: false }, 400);
  const from = p.status || (p.done ? "resolved" : "open"); p.status = st; p.done = st === "resolved" || st === "na"; p.statusAt = at;
  await D.prepare("UPDATE deliverables SET points=? WHERE id=?").bind(JSON.stringify(dl.points), dl.id).run();
  if (from !== st) await act(D, { ...aw, kind: "point_status", data: { label: dl.label, t: p.t || undefined, text: p.text.slice(0, 80), from, to: st, internal: !!p.internal } });
  return json({ ok: true });
}
async function removeFromSpace({ d, D, at }) {
  const tb = d.action === "removeComment" ? "comments" : "files", r = await D.prepare(`SELECT * FROM ${tb} WHERE id=? AND deleted_at IS NULL`).bind(clip(d.id, 40)).first();
  if (!r) return json({ ok: false }, 404);
  await D.prepare(`UPDATE ${tb} SET deleted_at=? WHERE id=?`).bind(at, r.id).run(); return json({ ok: true });
}
async function addToSpace({ ctx, d, D }) {
  const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.project, 40)).first(); if (!p) return json({ ok: false, error: "project" }, 404);
  if (d.action === "studioFile") return addFile(ctx, D, { project: p, by: "studio", by_name: "Eyeblink Studio", d });
  return addComment(ctx, D, { scope: "project", project: p, author: "studio", author_name: "Eyeblink Studio", body: d.body, links: d.links });
}
// what the studio does to one task: the task is found first, by its reference; these actions share the note that goes
// with them and the one way a change of status is written
const onTask = action => async c => {
  const { d, D, at, studio } = c;
  const t = parse(await D.prepare("SELECT t.*, p.name AS project_name FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.ref=?").bind(clip(d.task, 12)).first());
  if (!t) return json({ ok: false, error: "task" }, 404);
  const tw = { ...studio, client_email: t.client_email, project_id: t.project_id, task_id: t.id }, note = clip(d.note, 3000);
  const setStatus = async (to, extra) => {
    await D.prepare("UPDATE tasks SET status=?, studio_note=?, updated_at=?" + (to === "completed" ? ", completed_at=?" : "") + " WHERE id=?").bind(...[to, note || "", at].concat(to === "completed" ? [at] : []), t.id).run();
    await act(D, { ...tw, kind: "status", data: { from: t.status, to, note: note || undefined, ...(extra || {}) } });
    t.status = to;
  };
  return action({ ...c, t, tw, note, setStatus });
};
async function taskEdit({ d, D, at, t, tw }) {
  const f = {}; if (d.title !== undefined) { f.title = clip(d.title, 140); if (!f.title) return json({ ok: false, error: "title" }, 400); }
  if (d.description !== undefined) f.description = clip(d.description, 4000); if (d.type !== undefined) f.type = clip(d.type, 60);
  if (d.priority !== undefined) { if (!PRIORITIES.includes(d.priority)) return json({ ok: false }, 400); f.priority = d.priority; }
  if (d.assignee !== undefined) f.assignee = clip(d.assignee, 80) || null;
  const k = Object.keys(f); if (!k.length) return json({ ok: true });
  await D.prepare(`UPDATE tasks SET ${k.map(x => x + "=?").join(", ")}, updated_at=? WHERE id=?`).bind(...k.map(x => f[x]), at, t.id).run();
  await act(D, { ...tw, kind: "task_edited", data: { ref: t.ref, title: f.title || t.title, fields: k } });
  return json({ ok: true });
}
async function taskDelete({ env, D, studio, t }) {
  await D.batch([D.prepare("DELETE FROM deliverables WHERE task_id=?").bind(t.id), D.prepare("DELETE FROM comments WHERE task_id=?").bind(t.id), D.prepare("UPDATE files SET task_id=NULL WHERE task_id=?").bind(t.id), D.prepare("DELETE FROM tasks WHERE id=?").bind(t.id)]);
  await act(D, { ...studio, client_email: t.client_email, project_id: t.project_id, kind: "task_deleted", data: { ref: t.ref, title: t.title } });
  await unlinkTeam(env, new Set([t.ref]));
  return json({ ok: true });
}
async function commentOnTask({ ctx, d, D, t }) { return addComment(ctx, D, { scope: "task", task: t, author: "studio", author_name: "Eyeblink Studio", body: d.body, links: d.links }); }
async function deliver({ ctx, d, env, D, at, t, tw, note }) {
  if (!["accepted","progress","revision","feedback","final"].includes(t.status)) return json({ ok: false, error: "state" }, 409);
  const url = clip(d.url, 600); if (!isUrl(url)) return json({ ok: false, error: "url" }, 400);
  const v = ((await D.prepare("SELECT MAX(version) AS v FROM deliverables WHERE task_id=?").bind(t.id).first()).v || 0) + 1, fin = !!d.final, label = fin ? "Final" : "V" + v, to = fin ? "final" : "feedback";
  const id = "d_" + randHex(6);
  await D.prepare("UPDATE deliverables SET status='superseded' WHERE task_id=? AND status='sent'").bind(t.id).run();
  await D.prepare("INSERT INTO deliverables (id, task_id, project_id, client_email, version, label, is_final, title, url, links, note, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,'sent',?)")
    .bind(id, t.id, t.project_id, t.client_email, v, label, fin ? 1 : 0, clip(d.title, 140), url, JSON.stringify(cleanLinks(d.links)), note, at).run();
  await D.prepare("UPDATE tasks SET status=?, updated_at=? WHERE id=?").bind(to, at, t.id).run();
  await act(D, { ...tw, kind: "delivered", data: { label, version: v, final: fin, note: note || undefined } });
  if (t.status !== to) await act(D, { ...tw, kind: "status", data: { from: t.status, to } });
  t.status = to; later(ctx, tellAdmin(ctx, env, t, "deliver", { label, final: fin, note }));
  return json({ ok: true, id, label });
}
async function review({ ctx, d, env, D, t, note, setStatus }) {
  if (d.decision === "review") { await setStatus("review"); return json({ ok: true }); }
  if (d.decision === "accept") {
    const cd = clip(d.confirmed_date, 10); if (!isDate(cd)) return json({ ok: false, error: "date" }, 400);
    await D.prepare("UPDATE tasks SET confirmed_date=? WHERE id=?").bind(cd, t.id).run(); t.confirmed_date = cd;
    await setStatus("accepted", { confirmed_date: cd });
    later(ctx, tellAdmin(ctx, env, t, "accept", { note })); return json({ ok: true });
  }
  if (d.decision === "info") { if (!note) return json({ ok: false, error: "note" }, 400); await setStatus("info"); later(ctx, tellAdmin(ctx, env, t, "info", { note })); return json({ ok: true }); }
  if (d.decision === "reject") { await setStatus("rejected"); later(ctx, tellAdmin(ctx, env, t, "reject", { note })); return json({ ok: true }); }
  return json({ ok: false }, 400);
}
async function status({ ctx, d, env, t, note, setStatus }) {
  if (!STATUSES.includes(d.status)) return json({ ok: false }, 400);
  if (d.status === "accepted" && !t.confirmed_date) return json({ ok: false, error: "date first" }, 400);
  if (d.status === t.status) return json({ ok: true });
  await setStatus(d.status);
  later(ctx, tellAdmin(ctx, env, t, d.status === "progress" ? "progress" : d.status === "completed" ? "completed" : "status", { note }));
  return json({ ok: true });
}
async function date({ ctx, d, env, D, at, t, tw, note }) {
  const cd = clip(d.confirmed_date, 10); if (!isDate(cd)) return json({ ok: false, error: "date" }, 400);
  if (cd === t.confirmed_date) return json({ ok: true });
  await D.prepare("UPDATE tasks SET confirmed_date=?, updated_at=? WHERE id=?").bind(cd, at, t.id).run();
  await act(D, { ...tw, kind: "date_changed", data: { from: t.confirmed_date, to: cd, note: note || undefined } });
  const had = !!t.confirmed_date; t.confirmed_date = cd;
  if (had) later(ctx, tellAdmin(ctx, env, t, "date", { note }));
  return json({ ok: true });
}
async function dateDecision({ ctx, d, env, D, at, t, tw, note }) {
  const cr = t.change_request; if (!cr || cr.status !== "pending") return json({ ok: false, error: "no request" }, 404);
  cr.status = d.approve ? "approved" : "declined"; cr.decidedAt = at;
  const to = d.approve ? (isDate(d.date) ? d.date : cr.date) : t.confirmed_date;
  await D.prepare("UPDATE tasks SET change_request=?, confirmed_date=?, updated_at=? WHERE id=?").bind(JSON.stringify(cr), to, at, t.id).run();
  await act(D, { ...tw, kind: "date_change_decided", data: { approved: !!d.approve, from: t.confirmed_date, to } });
  t.confirmed_date = to; later(ctx, tellAdmin(ctx, env, t, d.approve ? "date" : "dateNo", { note }));
  return json({ ok: true });
}
// the actions this file answers, by the name the panel sends
export const actions = {
  recurring, recurringDelete, recurringRun, project, taskRename, taskMove, taskUnit: priceTask, taskExtras: priceTask, studioTask, point: reviewPoint,
  pointAdd: reviewPoint, removeComment: removeFromSpace, removeFile: removeFromSpace, studioFile: addToSpace, taskEdit: onTask(taskEdit),
  taskDelete: onTask(taskDelete), studioComment: c => c.d.scope === "project" ? addToSpace(c) : onTask(commentOnTask)(c), deliver: onTask(deliver),
  review: onTask(review), status: onTask(status), date: onTask(date), dateDecision: onTask(dateDecision),
};
