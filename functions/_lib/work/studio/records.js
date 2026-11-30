// What the studio does with its records of clients: the record and its photo, the brand library, archiving, and
// removing a client's or a project's data for good. One function per action; the table at the end names each the
// way the panel sends it (studio/actions.js gathers the tables).
import { json, randHex, setAvatar, purgeClient } from "../../shared.js";
import { now, clip, isUrl, act, userOf, brandOf } from "../core.js";
import { purgeCounts, purgeProject, CSTATUS, isEmail, clientRow } from "../clients.js";
// the studio fills in or corrects a client's brand library (the same rules as the client's own save)
async function brandSave({ d, D }) {
  const em = clip(d.email, 254).toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return json({ ok: false, error: "email" }, 400);
  const hex = /^#[0-9a-f]{6}$/i;
  const colors = (Array.isArray(d.colors) ? d.colors : []).slice(0, 24).map(c => ({ name: clip(c && c.name, 40), hex: String(c && c.hex || "").trim().toUpperCase() })).filter(c => hex.test(c.hex));
  const fonts = (Array.isArray(d.fonts) ? d.fonts : []).slice(0, 12).map(f => ({ name: clip(f && f.name, 60), use: clip(f && f.use, 60) })).filter(f => f.name);
  await D.prepare("INSERT INTO brand_kits (email, colors, fonts, style, music, updated_at) VALUES (?,?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET colors=excluded.colors, fonts=excluded.fonts, style=excluded.style, music=excluded.music, updated_at=excluded.updated_at")
    .bind(em, JSON.stringify(colors), JSON.stringify(fonts), clip(d.style, 1500), clip(d.music, 1500), now()).run();
  return json({ ok: true, brand: await brandOf(D, em) });
}
async function brandAssetDel({ d, env, D }) {
  const a = await D.prepare("SELECT * FROM brand_assets WHERE id=? AND deleted_at IS NULL").bind(clip(d.id, 40)).first(); if (!a) return json({ ok: false }, 404);
  await D.prepare("UPDATE brand_assets SET deleted_at=? WHERE id=?").bind(now(), a.id).run();
  if (env.R2) await env.R2.delete(a.key).catch(() => {});
  return json({ ok: true });
}
async function clientAvatar({ d, env, D }) {   // the studio sets or removes a client's photo (the same photo the client sets on their account page)
  const email = clip(d.email, 254).toLowerCase(); if (!isEmail(email)) return json({ ok: false, error: "email" }, 400);
  if (!(await userOf(env, email)) && !(await clientRow(D, email))) return json({ ok: false, error: "client" }, 404);
  const r = await setAvatar(env, email, d.data || null); return json(r, r.ok ? 200 : 400);
}
async function clientSave({ d, env, D, at, studio }) {
  const email = clip(d.email, 254).toLowerCase(); if (!isEmail(email)) return json({ ok: false, error: "email" }, 400);
  const name = clip(d.name, 120), old = await clientRow(D, email), u = await userOf(env, email);
  if (!old && !name && !u) return json({ ok: false, error: "name" }, 400);
  // the photo is set on its own (clientAvatar); a save without logo_url keeps it
  const logo = clip(d.logo_url, 600), f = { name: name || (old && old.name) || (u && u.name) || "", company: clip(d.company, 120), phone: clip(d.phone, 40), logo_url: d.logo_url === undefined ? ((old && old.logo_url) || (u && u.pic) || null) : (isUrl(logo) || logo.startsWith("/api/media/") ? logo : null), notes: clip(d.notes, 4000),
    status: CSTATUS.includes(d.status) ? d.status : (old ? old.status : "active") };
  if (old) await D.prepare("UPDATE clients SET name=?, company=?, phone=?, logo_url=?, notes=?, status=?, archived_at=?, updated_at=? WHERE id=?")
    .bind(f.name, f.company, f.phone, f.logo_url, f.notes, f.status, f.status === "archived" ? (old.archived_at || at) : null, at, old.id).run();
  else await D.prepare("INSERT INTO clients (id, email, name, company, phone, logo_url, notes, status, created_at, updated_at, archived_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .bind("c_" + randHex(6), email, f.name, f.company, f.phone, f.logo_url, f.notes, f.status, at, at, f.status === "archived" ? at : null).run();
  if (u && f.name && u.name !== f.name) { u.name = f.name; await env.EB.put("user:" + u.email, JSON.stringify(u)); }   // their account carries the same name
  await act(D, { ...studio, client_email: email, kind: old ? "client_updated" : "client_added", data: { name: f.name } });
  return json({ ok: true, id: (await clientRow(D, email)).id, account: !!u, role: u ? (u.role === "client" ? "client" : "customer") : null });
}
async function purgePreview({ d, env, D }) {
  if (d.project) { const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.project, 40)).first(); if (!p) return json({ ok: false }, 404);
    const n = async (sql) => ((await D.prepare(sql).bind(p.id).first()) || {}).n || 0;
    return json({ ok: true, project: { name: p.name, tasks: await n("SELECT COUNT(*) AS n FROM tasks WHERE project_id=?"), deliverables: await n("SELECT COUNT(*) AS n FROM deliverables WHERE project_id=?"),
      files: await n("SELECT COUNT(*) AS n FROM files WHERE project_id=?"), invoices: await n("SELECT COUNT(*) AS n FROM invoices WHERE project_id=?") } }); }
  const list = [].concat(d.emails || d.email || []).slice(0, 50).map(e => clip(e, 254).toLowerCase()).filter(Boolean), out = {};
  for (const e of list) out[e] = await purgeCounts(env, D, e);
  return json({ ok: true, counts: out });
}
async function clientPurge({ d, env, D }) {   // permanent: the panel asks for the e-mail typed back (one) or the count (several)
  if (d.confirm !== true) return json({ ok: false, error: "confirm" }, 400);
  const list = [].concat(d.emails || []).slice(0, 50).map(e => clip(e, 254).toLowerCase()).filter(e => /@/.test(e));
  for (const e of list) await purgeClient(env, D, e);
  return json({ ok: true, deleted: list.length });
}
async function projectPurge({ d, env, D, at, studio }) {
  const p = await D.prepare("SELECT * FROM projects WHERE id=?").bind(clip(d.id, 40)).first(); if (!p) return json({ ok: false }, 404);
  if (d.mode === "archive") { await D.prepare("UPDATE projects SET status='archived', updated_at=? WHERE id=?").bind(at, p.id).run(); await act(D, { ...studio, client_email: p.client_email, project_id: p.id, kind: "project_archived", data: { name: p.name } }); return json({ ok: true }); }
  if (d.confirm !== true) return json({ ok: false, error: "confirm" }, 400);
  const n = await purgeProject(env, D, p.id); await act(D, { ...studio, client_email: p.client_email, kind: "project_deleted", data: { name: p.name, tasks: n } });
  return json({ ok: true });
}
async function clientArchive({ d, D, at, studio }) {
  const c = await clientRow(D, clip(d.email, 254)); if (!c) return json({ ok: false }, 404);
  const arch = d.archive !== false;
  await D.prepare("UPDATE clients SET status=?, archived_at=?, updated_at=? WHERE id=?").bind(arch ? "archived" : "active", arch ? at : null, at, c.id).run();
  await act(D, { ...studio, client_email: c.email, kind: arch ? "client_archived" : "client_restored", data: { name: c.name } });
  return json({ ok: true });
}
// the actions this file answers, by the name the panel sends
export const actions = {
  brandSave, brandAssetDel, clientAvatar, clientSave, purgePreview, clientPurge, projectPurge, clientArchive,
};
