// When a request breaks on the server (_middleware.js catches it): the error is counted in D1 (table errors, one row per
// error per hour, kept 30 days) and the studio hears of it on Telegram, the first time in each hour. Only the live site
// tells, not a preview or a local copy. The note carries the route and the error, never what was sent: no query string,
// no part of a link after its first segment (/d/<token> is /d), no quoted text from the request.
import { telegram, nowDamascus, arCount, SITE } from "./shared.js";
import { table } from "./db.js";
const HOST = new URL(SITE).host;
const SEEN = new Map();   // per worker instance: what was told this hour, for when D1 itself is what fails
// /api/work stays /api/work; any other address keeps its first segment only, since links can carry secrets
export const routeOf = path => { const p = path.split("/"); return p[1] === "api" ? p.slice(0, 3).join("/") : "/" + (p[1] || ""); };
// the error in one line; a double-quoted piece is cut out (a JSON parse error quotes what was sent)
export const errorText = e => String((e && e.name ? e.name + ": " : "") + ((e && e.message) || e)).replace(/"[^"]*"/g, '"…"').replace(/\s+/g, " ").slice(0, 200);
const hourOf = ms => new Date(ms).toISOString().slice(0, 13);
export async function reportError(env, request, e) {
  const url = new URL(request.url), route = routeOf(url.pathname), method = request.method, message = errorText(e);
  const key = method + " " + route + " " + message, now = Date.now(), hour = hourOf(now);
  let n = 1, before = 0;
  try {
    const D = await table(env, "errors");
    if (D) {
      n = (await D.prepare("INSERT INTO errors (key, hour, route, method, message, n) VALUES (?1, ?2, ?3, ?4, ?5, 1) ON CONFLICT(key, hour) DO UPDATE SET n = n + 1 RETURNING n")
        .bind(key, hour, route, method, message).first()).n;
      if (n === 1) before = (await D.prepare("SELECT COALESCE(SUM(n), 0) AS s FROM errors WHERE key = ? AND hour < ? AND hour >= ?").bind(key, hour, hourOf(now - 864e5)).first()).s;
      if (Math.random() < 0.02) await D.prepare("DELETE FROM errors WHERE hour < ?").bind(hourOf(now - 30 * 864e5)).run();
    }
  } catch { /* D1 failing: still told, once an hour per worker instance (SEEN) */ }
  if (n !== 1 || SEEN.get(key) === hour || url.host !== HOST) return;
  if (SEEN.size > 200) SEEN.clear();
  SEEN.set(key, hour);
  const commit = String(env.CF_PAGES_COMMIT_SHA || "").slice(0, 7);
  await telegram(env, "⚠️ خطأ في الموقع\nتعطّل طلب على المسار " + route + " (" + method + ").\nالخطأ: " + message +
    (before ? "\nتكرّر " + arCount(before, "مرة واحدة", "مرتين", "مرات", "مرة") + " خلال آخر 24 ساعة." : "") +
    (commit ? "\nالنسخة: " + commit : "") + "\nالوقت: " + nowDamascus());
}
