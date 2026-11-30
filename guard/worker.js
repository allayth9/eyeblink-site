// The guard: a small Worker of its own beside the site (the site cannot report that it is down). Every 5 minutes it asks
// the live site's /api/health and, when the site is well, calls /api/tick, the site's clock for its own jobs (the morning
// digest, reminders, the weekly backup…), which used to wait for someone to open the site. The studio hears on Telegram:
//   when the site stops answering, after two failed checks in a row (a blip stays quiet), and once more when it is back;
//   each day at 10:00 (Damascus), when the newest weekly backup is more than 8 days old (it is made when the panel opens);
//   each Sunday at 10:00, the week in a few lines: silence means all is well, and a Sunday with no note means the guard stopped.
// Its state is one KV value (guard:state), written only when something changes. It reads the week's server errors from
// D1 (written by the site, _lib/errors.js) and the backups' dates from R2. Setup and deploy: guard/wrangler.toml.
import { telegram, nowDamascus, arCount, SITE } from "../functions/_lib/shared.js";
import { table } from "../functions/_lib/db.js";

export default { scheduled(event, env, ctx) { ctx.waitUntil(watch(env, new Date(event.scheduledTime))); } };

const HOST = new URL(SITE).host;
const CODES = { 500: "خطأ في الخادم", 502: "بوابة غير صالحة", 503: "الخدمة غير متاحة", 504: "انتهت مهلة البوابة", 521: "الخادم متوقف", 522: "تعذّر الوصول إلى الخادم", 523: "الخادم غير قابل للوصول", 524: "انتهت مهلة الخادم" };
// the site's answer, in words when it is not well
export async function health() {
  try {
    const r = await fetch(SITE + "/api/health", { headers: { "user-agent": "eyeblink-guard" }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return { ok: false, why: "خطأ " + r.status + (CODES[r.status] ? " (" + CODES[r.status] + ")" : "") };
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) return { ok: false, why: "جواب غير مفهوم" };
    if (!j.kv || !j.db) return { ok: false, why: "التخزين لا يجيب (" + [!j.kv && "KV", !j.db && "D1"].filter(Boolean).join(" و") + ")", commit: j.commit };
    return { ok: true, commit: j.commit };
  } catch (e) { return { ok: false, why: e && e.name === "TimeoutError" ? "لم يُجب خلال 10 ثوانٍ" : "تعذّر الاتصال" }; }
}

// the site's own jobs (api/tick.js: the morning digest, reminders, recurring tasks, the weekly backup…) run on this clock,
// not only when someone opens the site; whatever the answer, the guard goes on (a job that breaks is told by the site itself)
export async function tick() {
  try { await fetch(SITE + "/api/tick", { headers: { "user-agent": "eyeblink-guard" }, signal: AbortSignal.timeout(25000) }); } catch {}
}

// Damascus wall time: the day (for "once a day"), the hour and the weekday
const parts = d => Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Damascus", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short" })
  .formatToParts(d).map(p => [p.type, p.value]));
const dayOf = d => { const p = parts(d); return p.year + "-" + p.month + "-" + p.day; };
const clock = (d, now) => dayOf(d) === dayOf(now) ? d.toLocaleTimeString("ar-u-nu-latn", { timeZone: "Asia/Damascus", hour: "numeric", minute: "2-digit" }) : nowDamascus(d);
const span = ms => { const m = Math.max(1, Math.round(ms / 60000)), h = Math.floor(m / 60), r = m % 60;
  return [h && arCount(h, "ساعة", "ساعتين", "ساعات", "ساعة"), r && arCount(r, "دقيقة واحدة", "دقيقتين", "دقائق", "دقيقة")].filter(Boolean).join(" و"); };
const ago = days => days < 1 ? "اليوم" : days < 2 ? "أمس" : "قبل " + arCount(days, "يوم", "يومين", "أيام", "يوماً");
const dayMonth = d => d.toLocaleDateString("ar-u-nu-latn", { timeZone: "Asia/Damascus", day: "numeric", month: "long" });

// the newest weekly backup on R2 (backups/<moment>.json or .ebk; the purge copies under backups/purge/ are not counted);
// undefined when R2 cannot be read, null when there is none
async function newestBackup(env) {
  try {
    const l = await env.R2.list({ prefix: "backups/", delimiter: "/" });
    return l.objects.filter(o => /^backups\/[^/]+\.(json|ebk)$/.test(o.key)).map(o => new Date(o.uploaded)).sort((a, b) => b - a)[0] || null;
  } catch { return undefined; }
}
// the week's server errors (the site counts them in D1); null when D1 cannot be read
async function weekErrors(env, now) {
  try { return await (await table(env, "errors")).prepare("SELECT COALESCE(SUM(n), 0) AS n, MAX(hour) AS last FROM errors WHERE hour >= ?").bind(new Date(now - 7 * 864e5).toISOString().slice(0, 13)).first(); }
  catch { return null; }
}

export async function watch(env, now = new Date(), look = health, jobs = tick) {
  const say = text => telegram(env, text);
  const before = (await env.EB.get("guard:state")) || "{}", S = JSON.parse(before);
  S.outages = (S.outages || []).filter(o => now - new Date(o.to) < 7 * 864e5);
  const h = await look();
  if (h.ok) await jobs();
  // the first note that reaches Telegram says the guard is on (until the secrets are set, it is tried again each run)
  if (!S.hello && h.ok && (await say("🛡 الحارس يعمل\nيفحص " + HOST + " كل 5 دقائق، ويخبرك هنا إن توقّف أو تأخرت النسخة الاحتياطية.\nالموقع الآن: يعمل" + (h.commit ? "، النسخة " + h.commit : "") + "."))?.ok) S.hello = 1;
  if (!h.ok) {
    if (!S.fails) S.since = now.toISOString();
    S.fails = Math.min((S.fails || 0) + 1, 2);   // counting further changes nothing, and would spend a KV write every 5 minutes
    if (S.fails === 2 && !S.told) {
      S.told = true;
      await say("🔴 الموقع لا يستجيب\n" + HOST + " لم يُجب على فحصين متتاليين، منذ " + clock(new Date(S.since), now) + ".\nآخر جواب: " + h.why + ".\nستصلك رسالة حين يعود.");
    }
  } else {
    if (S.told) {
      S.outages.push({ from: S.since, to: now.toISOString() });
      await say("🟢 عاد الموقع\nتوقّف " + span(now - new Date(S.since)) + "، من " + clock(new Date(S.since), now) + " إلى " + clock(now, now) + "." + (h.commit ? "\nالنسخة: " + h.commit : ""));
    }
    delete S.fails; delete S.since; delete S.told;
  }
  const p = parts(now), day = dayOf(now), since = d => ago(Math.floor((now - d) / 864e5));
  if (p.hour === "10" && S.daily !== day) {
    S.daily = day;
    const last = await newestBackup(env);
    if (last === null || (last && now - last > 8 * 864e5))
      await say("🗄 النسخة الاحتياطية متأخرة\n" + (last ? "آخر نسخة أسبوعية صُنعت " + since(last) + " (" + dayMonth(last) + ")." : "لا توجد نسخة أسبوعية بعد.") +
        "\nتُصنع النسخة حين تُفتح لوحة التحكم، فافتحها مرة:\n" + SITE + "/admin/");
  }
  if (p.hour === "10" && p.weekday === "Sun" && S.weekly !== day) {
    S.weekly = day;
    const k = S.outages.length, down = S.outages.reduce((t, o) => t + (new Date(o.to) - new Date(o.from)), 0);
    const e = await weekErrors(env, now), last = await newestBackup(env);
    await say("✅ الموقع هذا الأسبوع\n" + (h.ok ? "" : "الآن: لا يستجيب (" + h.why + ").\n") +
      (k ? "توقّف " + arCount(k, "مرة واحدة", "مرتين", "مرات", "مرة") + "، " + (k > 1 ? "مجموعها " : "") + span(down) + "." : "لم يتوقّف.") +
      "\nأخطاء السيرفر: " + (!e ? "تعذّرت قراءتها." : e.n ? e.n + "، آخرها " + dayMonth(new Date(e.last + ":00:00Z")) + "." : "لا شيء.") +
      "\nآخر نسخة احتياطية: " + (last ? since(last) : last === null ? "لا توجد" : "تعذّرت قراءتها") + "." + (h.commit ? "\nالنسخة: " + h.commit : ""));
  }
  if (!S.outages.length) delete S.outages;
  const after = JSON.stringify(S);
  if (after !== JSON.stringify(JSON.parse(before))) await env.EB.put("guard:state", after);   // written only when something changed
}
