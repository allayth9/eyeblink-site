// The workspace's common ground: the fixed lists (task statuses, project types…), small helpers for dates and text,
// reading rows back into objects, and the few lookups every part needs (a client's own project or task, the activity log).
// The workspace (/api/work, functions/api/work.js) is built in parts, each using only the ones before it:
// core → agreement → billing → reports → notify → space → jobs → clients → client/ and studio/ (what each side reads
// and does, one function per action) → the route itself.
import { randHex, SITE, brandKit } from "../shared.js";
export const STATUSES = ["new","review","info","accepted","progress","feedback","revision","final","completed","rejected","cancelled"];
export const OPEN = ["new","review","info","accepted","progress","feedback","revision","final"];
export const PRIORITIES = ["normal","high","urgent"];
export const PTYPES = ["program","monthly","campaign","design","once","content","editing","motion","commercial","custom"];   // program: episodes on a rhythm (cadence)
const DAYS = ["sat","sun","mon","tue","wed","thu","fri"];
// program: the publishing days only (one or several); an older record kept {per, day}
export const cadenceOf = (type, c) => { if (type !== "program" || !c) return null;
  const pick = new Set([].concat(c.days || c.day || []).map(String)), days = DAYS.filter(d => pick.has(d));
  return days.length ? JSON.stringify({ days }) : null; };
export const FILE_CATS = ["brand","raw","reference","document","other"];
const TC = /^(\d{1,2}:)?\d{1,2}:\d{2}$/;
export const now = () => new Date().toISOString();
export const today = () => new Date().toISOString().slice(0, 10);
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(Date.parse(s + "T00:00:00Z"));
export const clip = (v, m) => String(v ?? "").trim().slice(0, m);
export function cleanLinks(list){ return (Array.isArray(list) ? list : []).slice(0, 12).map(x => ({ label: clip(x && x.label, 80), url: clip(x && x.url, 600) })).filter(x => /^https?:\/\/[^\s]+$/i.test(x.url)); }
export function parse(t){ if (!t) return t; try { t.links = JSON.parse(t.links || "[]"); } catch { t.links = []; } try { t.extras = t.extras ? JSON.parse(t.extras) : null; } catch { t.extras = null; } try { t.brief = t.brief ? JSON.parse(t.brief) : null; } catch { t.brief = null; } try { t.change_request = t.change_request ? JSON.parse(t.change_request) : null; } catch { t.change_request = null; } return t; }
export function parseP(p){ if (!p) return p; try { p.services = JSON.parse(p.services || "[]"); } catch { p.services = []; } try { p.terms = p.terms ? JSON.parse(p.terms) : null; } catch { p.terms = null; } try { p.carry = p.carry ? JSON.parse(p.carry) : {}; } catch { p.carry = {}; } return p; }
export function parseA(a){ try { a.data = JSON.parse(a.data || "{}"); } catch { a.data = {}; } return a; }
export function parseD(x){ try { x.links = JSON.parse(x.links || "[]"); } catch { x.links = []; } try { x.points = JSON.parse(x.points || "[]"); } catch { x.points = []; } x.is_final = !!x.is_final; return x; }
export function parseC(x){ try { x.links = JSON.parse(x.links || "[]"); } catch { x.links = []; } return x; }
const PT_KIND = ["edit", "ask", "note", "love"];
export const PT_ST = ["open", "progress", "resolved", "na"];
export function cleanPoints(list){ return (Array.isArray(list) ? list : []).slice(0, 30).map(x => ({ t: TC.test(clip(x && x.t, 8)) ? clip(x.t, 8) : "", text: clip(x && x.text, 600), kind: PT_KIND.includes(x && x.kind) ? x.kind : "edit", status: "open", done: false })).filter(x => x.text); }
// what the client sees of a version: everything but the studio's internal notes
export const forClient = list => list.map(d => ({ ...d, points: (d.points || []).filter(p => !p.internal) }));
export const isUrl = u => /^https?:\/\/[^\s]+$/i.test(u || "");
export const excerpt = (t, n) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
export async function newRef(D){ for (let i = 0; i < 6; i++) { const r = "T-" + randHex(3).toUpperCase().slice(0, 5); if (!(await D.prepare("SELECT 1 FROM tasks WHERE ref=?").bind(r).first())) return r; } return "T-" + randHex(4).toUpperCase(); }
export async function act(D, a){ await D.prepare("INSERT INTO activity (at, actor, actor_name, client_email, project_id, task_id, kind, data) VALUES (?,?,?,?,?,?,?,?)")
  .bind(now(), a.actor, a.actor_name || "", a.client_email || null, a.project_id || null, a.task_id || null, a.kind, JSON.stringify(a.data || {})).run(); }
// what a signed-in client may see: projects they own or are a member of
export const MINE = "(SELECT id FROM projects WHERE client_email=?1 UNION SELECT project_id FROM project_members WHERE email=?1)";
export async function myProject(D, email, id){ return D.prepare(`SELECT * FROM projects WHERE id=?2 AND id IN ${MINE}`).bind(email, id).first(); }
export async function myTask(D, email, ref){ return D.prepare(`SELECT t.*, p.name AS project_name FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.ref=?2 AND t.project_id IN ${MINE}`).bind(email, ref).first(); }
// the name the studio gave a client (clients.name) is their name everywhere: e-mails, invoices, notices; an account still holding the old one is brought in line
export async function userOf(env, email){ const v = await env.EB.get("user:" + String(email || "").toLowerCase()); if (!v) return null; const u = JSON.parse(v);
  if (u.role === "client" && env.DB) { const c = await env.DB.prepare("SELECT name FROM clients WHERE email=?").bind(u.email).first().catch(() => null);
    if (c && c.name && c.name !== u.name) { u.name = c.name; await env.EB.put("user:" + u.email, JSON.stringify(u)); } }
  return u; }
export async function studioNames(env){ if (!env.DB) return {}; const r = await env.DB.prepare("SELECT email, name FROM clients WHERE name IS NOT NULL AND name<>''").all().catch(() => ({ results: [] })); return Object.fromEntries(r.results.map(x => [x.email, x.name])); }
export const adminLink = ref => SITE + "/admin/#tasks/" + ref;
export const ST_LABEL = { ar:{ new:"طلب جديد", review:"قيد المراجعة", info:"بانتظار معلوماتك", accepted:"تم القبول", progress:"قيد التنفيذ", feedback:"بانتظار ملاحظاتك", revision:"تعديلات مطلوبة", final:"التسليم النهائي", completed:"مكتملة", rejected:"مرفوضة", cancelled:"ملغاة" },
                   en:{ new:"New request", review:"Under review", info:"Awaiting your information", accepted:"Accepted", progress:"In progress", feedback:"Awaiting your feedback", revision:"Revision requested", final:"Final delivery", completed:"Completed", rejected:"Rejected", cancelled:"Cancelled" } };
export const fmtDate = (d, lang) => { try { return new Date(d + "T12:00:00Z").toLocaleDateString(lang === "en" ? "en-GB" : "ar-u-nu-latn", { weekday:"long", year:"numeric", month:"long", day:"numeric" }); } catch { return d; } };
// a task's creative brief
const BRIEF_KEYS = ["goal","audience","format","duration","tone","message","cta","music","brand"];
// the brand library, read for the client page and for a task that uses it
export async function brandOf(D, email){ const k = await brandKit(D, email); k.assets = k.assets.map(a => ({ ...a, url: SITE + "/api/up/" + a.key })); return k; }
// a task that uses the library carries a short summary in its brief and the library's files among its links (the studio sees both as they are today)
export function brandBrief(b, ar){
  const out = [];
  if (b.colors.length) out.push((ar ? "الألوان: " : "Colours: ") + b.colors.map(c => (c.name ? c.name + " " : "") + c.hex).join("، "));
  if (b.fonts.length) out.push((ar ? "الخطوط: " : "Fonts: ") + b.fonts.map(f => f.name + (f.use ? " (" + f.use + ")" : "")).join("، "));
  if (b.style) out.push((ar ? "الأسلوب: " : "Style: ") + b.style);
  if (b.music) out.push((ar ? "الموسيقى: " : "Music: ") + b.music);
  return out.join(" · ") || (ar ? "مكتبة الهوية المعتمدة" : "The approved brand library");
}
export function cleanBrief(b){ if (!b || typeof b !== "object") return null; const o = {}; for (const k of BRIEF_KEYS) { const v = clip(b[k], 600); if (v) o[k] = v; } return Object.keys(o).length ? o : null; }
export const monthOf = d => String(d || "").slice(0, 7);
export const isMonth = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || "");
export async function quotaUse(D, pid, month){ return (await D.prepare("SELECT COUNT(*) AS n FROM tasks WHERE project_id=? AND substr(created_at,1,7)=? AND status NOT IN ('cancelled','rejected')").bind(pid, month || monthOf(now())).first()).n; }
export const htmlRes = (t, st) => new Response(t, { status: st || 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "SAMEORIGIN" } });
// the Gulf's clock (UTC+4), read through a Date's UTC fields
export const gulf = () => new Date(Date.now() + 4 * 3600e3);
export const rMonth = (m, en) => new Date(m + "-15T12:00:00Z").toLocaleDateString(en ? "en-GB" : "ar-u-nu-latn", { month: "long", year: "numeric" });
