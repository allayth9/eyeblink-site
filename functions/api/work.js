import { isAdmin, json, bodyOf, currentUser, later } from "../_lib/shared.js";
import { db } from "../_lib/db.js";
import { cleanNotify, tgHook } from "../_lib/work/notify.js";
import { sweepNotify } from "../_lib/work/jobs.js";
import { clientGet } from "../_lib/work/client/views.js";
import { clientPost } from "../_lib/work/client/actions.js";
import { studioGet } from "../_lib/work/studio/views.js";
import { studioPost, isStudioAction } from "../_lib/work/studio/actions.js";
// The workspace: /api/work. This file is only the door: it settles who is asking and hands the request on.
//   reading (GET)   ?admin=… → studio/views.js (the panel's session); anything else → client/views.js
//   doing (POST)    an action the studio's tables name → studio/actions.js (the panel's session); any other name
//                   → client/actions.js; ?tg=hook → Telegram's own calls (notify.js, checked by Telegram's secret)
// A client here is a signed-in account with the role "client" that has chosen its own password; it reads and changes
// only its own projects and tasks. Accounts stay in KV ("EB"); the workspace lives in D1 ("DB", functions/_lib/db.js).
// The parts behind this file, and how to add an action: functions/README.md.
//
// The main requests (the tables in client/actions.js and studio/*.js name every action).
// Active Client:
//   GET  /api/work?view=dash            summary, projects, recent tasks, upcoming dates, activity
//   GET  /api/work?project=ID           one project with its tasks and activity
//   GET  /api/work?task=REF             one task with its activity
//   POST /api/work { action:"task", project, title, type, description, details, notes, priority, requested_date, links }
//                  { action:"reply", task, text, links }            answer the studio's request for information
//                  { action:"dateChange", task, date, reason }       ask to move the confirmed date (the studio decides)
//                  { action:"tasks", project, items:[{ title, … same fields as "task" }] }   up to 10 tasks in one go
//                  { action:"cancel", task }                         only before the studio accepts it
//                  { action:"decide", task, deliverable, decision:"approve"|"changes", note, points:[{t:"00:12", text}] }   on the latest version
//                  { action:"comment", scope:"task"|"project", task|project, body, links }   { action:"deleteComment", id }   (own only)
//                  { action:"file", project, category, title, url, note }   { action:"deleteFile", id }   (own only)
// Studio (the panel's session):
//   GET  /api/work?admin=1[&status=&client=&project=]
//   POST /api/work { action:"project", id?, client_email, name, description, type, services, start_date, end_date, status, quota }
//                  { action:"review", task, decision:"review"|"accept"|"info"|"reject", confirmed_date, note }
//                  { action:"status", task, status, note }  { action:"date", task, confirmed_date, note }
//                  { action:"dateDecision", task, approve, date }
//                  { action:"deliver", task, url, title, note, final, links }   V1, V2… or Final (a Google Drive link, etc.)
//                  { action:"point", deliverable, index, done }   tick off a revision point
//                  { action:"studioComment", scope, task|project, body, links }  { action:"removeComment", id }
//                  { action:"studioFile", project, category, title, url, note }  { action:"removeFile", id }
//   GET  /api/work?admin=1&space=PROJECT_ID   that project's discussion, files and deliveries
//   GET  /api/work?admin=1&view=notify       studio inbox, delivery log (e-mail / WhatsApp), WhatsApp setup status
//   POST /api/work { action:"studioRead", ids|all }  { action:"retryNotif", id }  { action:"waConfig", … }  { action:"waTest", phone, lang }
// Billing (Phase 6): invoices for clients, kept by hand (no payment gateway): six statuses — pending, partial, paid, overdue
// (pending/partial past the due date), cancelled, refunded. Same numbering as the order invoices (D1 "seq", see newInvoice).
//   client: GET ?view=invoices | ?invoiceDoc=ID (printable page)
//   studio: GET ?admin=1&view=billing | ?admin=1&invoiceDoc=ID | ?admin=1&view=reports&from=&to= | ?admin=1&profile=EMAIL
//           POST { action:"invoice", id?, client_email, project_id, title, period, items:[{desc,qty,unit}], currency, discount, issue_date, due_date, note, send }
//                { action:"invoicePay", id, amount, method, date, note }  { action:"invoiceUnpay", id, index }  { action:"invoicePayEdit", id, index, method, date, note }
//                { action:"dprojectSave", id, email, kind, name, value, currency, schedule:[{id,label,pct,link}] }  { action:"dprojectDelete", id }  { action:"invoiceKind", id, dproject, dstage }
//                { action:"invoiceStatus", id, status:"cancelled"|"refunded"|"reopen", amount, note }  { action:"invoiceSend", id }  { action:"invoiceDelete", id }
// Extensions (Phase 7): monthly quota per project (tasks beyond it are flagged, not blocked), a creative brief on each task,
// recurring tasks made by the studio (weekly / monthly), a monthly report per project (page + PDF, sent by hand or on the 1st),
// the project's Google Drive folder, and timecodes in comments.
//   client: GET ?report=PROJECT&month=YYYY-MM | ?reportDoc=PROJECT&month=YYYY-MM
//   studio: GET ?admin=1&report=… | ?admin=1&reportDoc=…   POST { action:"recurring", id?, project_id, title, type, description, every:"week"|"month", dow, dom, due_days, start, active }
//           { action:"recurringDelete", id }  { action:"recurringRun", id }  { action:"sendReport", project, month }
// Notifications (Phase 5): every studio decision becomes one event → in-app (always) + e-mail + WhatsApp, each by the client's own
// preferences. WhatsApp goes only to a number the client confirmed with explicit consent, through Meta's official Cloud API, and a
// failed send never blocks the work: it is logged and retried (5 min, 30 min, 2 h).
//   client: GET ?view=notifications | ?view=unread | ?view=prefs   POST { action:"read", ids|all }  { action:"prefs", email_cats, wa_cats, wa_phone, wa_consent }
export async function onRequestGet(ctx) {
  const { request, env } = ctx, q = new URL(request.url).searchParams;
  later(ctx, sweepNotify(env));
  if (q.get("admin")) return studioGet(request, env, q);
  const u = await currentUser(request, env); if (!u) return json({ ok: false, error: "login" }, 401);
  if (u.role !== "client") return json({ ok: false, error: "not client" }, 403);
  if (u.mustChange) return json({ ok: false, error: "password" }, 403);   // a temporary password: choose your own first
  const D = await db(env); if (!D) return json({ ok: false, error: "db" }, 503);
  return clientGet({ env, q, u, D });
}
export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  if (new URL(request.url).searchParams.get("tg") === "hook") return tgHook(ctx);
  const d = await bodyOf(request) || {};
  if (isStudioAction(d.action)) {
    if (!(await isAdmin(request, env))) return json({ ok: false }, 401);
    ctx.notify = cleanNotify(d.notify);   // the send sheet: channels and time for whatever this action tells the client
    return studioPost(ctx, d);
  }
  const u = await currentUser(request, env); if (!u) return json({ ok: false, error: "login" }, 401);
  if (u.role !== "client") return json({ ok: false, error: "not client" }, 403);
  if (u.mustChange) return json({ ok: false, error: "password" }, 403);   // a temporary password: choose your own first
  const D = await db(env); if (!D) return json({ ok: false, error: "db" }, 503);
  return clientPost({ ctx, request, env, d, u, D });
}
