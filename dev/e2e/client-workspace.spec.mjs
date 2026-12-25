// The client workspace from end to end, through its API (/api/work): a client becomes an Active Client, the studio opens
// a project and an agreement, tasks go through review → delivery → changes → approval, then comments, files, the brand
// library, recurring tasks, invoices and credit, reports, notifications and the automatic rules, and the clean-up.
// Another client sees none of it. With WORK_RECORD=<file> every answer is written out, in order, so two versions of the
// code can be compared answer by answer (how the split of work.js was checked; recording.mjs makes two files comparable).
// Named to run before security.spec (alphabetical), which locks this address out of the panel at the very end.
import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { ADMIN_PASSWORD } from "../playwright.config.mjs";

const RECORD = process.env.WORK_RECORD || "", REC = [];
const SETTLE = RECORD ? 350 : 120;   // what an action tells the client is written after the answer (waitUntil): give it a moment
const pause = ms => new Promise(r => setTimeout(r, ms));
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const MONTH = day(0).slice(0, 7);
const ALICE = "ws-alice@example.test", BOB = "ws-bob@example.test", TEMP = "ws-temp@example.test", WALKIN = "ws-walkin@example.test";
const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n").toString("base64");
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";   // one pixel
const DEVICE = "https://fcm.googleapis.com/fcm/send/e2e-device";
const KINDS = ["accept", "reject", "progress", "status", "date", "dateNo", "completed", "info", "deliver", "comment", "project", "file", "invoice", "invoicePaid", "invoiceDue",
  "recurring", "report", "added", "invoiceSoon", "invoiceFollow", "reviewWaiting", "infoWaiting", "periodReport", "extras", "teamSoon", "teamLate"];

test("the workspace, from the first project to the clean-up", async ({ browser, request }) => {
  test.setTimeout(300_000);
  const aliceCtx = await browser.newContext(), bobCtx = await browser.newContext();
  const studio = { api: request, headers: { authorization: "Bearer " + ADMIN_PASSWORD } }, alice = { api: aliceCtx.request }, bob = { api: bobCtx.request }, nobody = { api: request };
  // one call: the status is checked (want: a number, or a list of allowed ones), the answer is kept for the record
  const call = async (name, who, method, path, data, want = 200) => {
    const r = await who.api.fetch(path, { method, headers: who.headers, ...(data !== undefined ? { data } : {}) });
    const type = r.headers()["content-type"] || "";
    const body = type.includes("json") ? await r.json() : type.startsWith("text/") ? await r.text() : `<${type}: ${(await r.body()).length} bytes>`;
    REC.push({ name, status: r.status(), type: type.split(";")[0], body });
    expect([].concat(want), name + " → " + r.status() + " " + JSON.stringify(body).slice(0, 300)).toContain(r.status());
    if (method !== "GET") await pause(SETTLE);
    return body;
  };
  const get = (name, who, query, want) => call(name, who, "GET", "/api/work" + query, undefined, want);
  const post = (name, who, data, want) => call(name, who, "POST", "/api/work", data, want);
  const S = (name, data, want) => post("studio " + name, studio, data, want);
  const A = (name, data, want) => post("alice " + name, alice, data, want);

  // ---- accounts: nobody is a client until the studio says so ----
  for (const [who, name, email] of [[alice, "Alice", ALICE], [bob, "Bob", BOB]])
    await call("register " + name, who, "POST", "/api/account", { action: "register", name, email, password: "e2e-pass-123456" });
  await get("no session", nobody, "", 401);
  await get("a customer is not a client", alice, "", 403);
  await S("project: for someone who is not a client yet", { action: "project", client_email: ALICE, name: "x" }, 409);
  await call("an action of the studio, from nobody", nobody, "POST", "/api/work", { action: "project", client_email: ALICE, name: "x" }, 401);
  for (const email of [ALICE, BOB]) await call("make client " + email, studio, "POST", "/api/access", { action: "setRole", email, role: "client" });
  await get("alice: empty home", alice, "");
  const temp = await call("studio prepares an account", studio, "POST", "/api/access", { action: "createAccount", email: TEMP, name: "Temp Client", lang: "en" });
  const tempCtx = await browser.newContext(), tmp = { api: tempCtx.request };
  await call("the prepared client signs in", tmp, "POST", "/api/account", { action: "login", email: TEMP, password: temp.password });
  await get("a temporary password: nothing to read yet", tmp, "", 403);
  await post("a temporary password: nothing to do yet", tmp, { action: "tip", k: "welcome" }, 403);
  await tempCtx.close();
  // what is not an action of the studio is nobody's: a list, or a name every object carries, goes the client's way (and finds no session)
  await S("an action sent as a list", { action: ["project"], client_email: ALICE, name: "x" }, 401);
  for (const name of ["constructor", "toString", "__proto__", "hasOwnProperty"]) await S("an action named " + name, { action: name }, 401);
  await S("no action at all", {}, 401);

  // ---- the client's record and agreement, the projects ----
  await S("clientSave", { action: "clientSave", email: ALICE, name: "Alice Co", company: "Alice Company", phone: "+971500000001", notes: "Prefers mornings" });
  await S("clientSave: bad e-mail", { action: "clientSave", email: "nope" }, 400);
  await S("clientSave: no account yet", { action: "clientSave", email: WALKIN, name: "Walk-in Co", phone: "+971500000002" });
  await S("clientSave: nothing to save", { action: "clientSave", email: "ghost@example.test" }, 400);
  await S("clientTerms", { action: "clientTerms", email: ALICE, terms: { mode: "package", price: 900, cur: "$", units: [{ id: "reel", name: "Reel", inc: 2, price: 120 }, { id: "post", name: "Poster", inc: 4, price: 40 }],
    extras: [{ id: "rush", name: "Rush delivery", kind: "flat", amount: 50 }, { id: "sub", name: "Subtitles", kind: "pct", amount: 20 }, { id: "len", name: "Extra length", kind: "dur", amount: 15, max: 60, step: 30 }] } });
  const P1 = (await S("project", { action: "project", client_email: ALICE, name: "Monthly reels", description: "Reels and posters every month", type: "monthly", services: ["Reels", "Posters"], start_date: day(-20), end_date: day(40), quota: 2,
    drive_url: "https://drive.google.com/drive/folders/e2e", auto_report: true, in_pkg: true })).id;
  const P3 = (await S("project: a program", { action: "project", client_email: ALICE, name: "Podcast", type: "program", cadence: { days: ["sun", "wed"] } })).id;
  const PB = (await S("project: bob", { action: "project", client_email: BOB, name: "Bob's launch", type: "campaign" })).id;
  const PW = (await S("project: a client with no account", { action: "project", client_email: WALKIN, name: "Walk-in film", type: "once" })).id;
  await S("project: no name", { action: "project", client_email: ALICE, name: " " }, 400);
  await S("project: update one that is not there", { action: "project", id: "p_none", client_email: ALICE, name: "x" }, 404);
  await S("project: update", { action: "project", id: P1, client_email: ALICE, name: "Monthly reels", description: "Reels and posters, monthly", type: "monthly", services: ["Reels", "Posters", "Stories"], start_date: day(-20), end_date: day(40), quota: 2,
    drive_url: "https://drive.google.com/drive/folders/e2e", auto_report: true, in_pkg: true });
  await S("project: no such client", { action: "project", client_email: "ghost@example.test", name: "x" }, 404);
  const P2 = (await A("projectNew", { action: "projectNew", name: "Ramadan campaign", type: "campaign", description: "Three weeks" })).id;
  await A("projectNew: no name", { action: "projectNew", name: "" }, 400);

  // ---- tasks: asked for by the client, added by the studio ----
  const R1 = (await A("task", { action: "task", project: P1, title: "Launch reel", type: "Reel", description: "30s vertical", details: "Open on the logo", notes: "No voice-over", priority: "high", requested_date: day(7),
    requested_at: day(7) + "T09:00:00.000Z", requested_tz: "Asia/Dubai", links: [{ label: "Reference", url: "https://example.com/ref" }, { label: "bad", url: "javascript:alert(1)" }], brief: { goal: "Awareness", audience: "Gulf", tone: "Calm" } })).ref;
  const many = await A("tasks", { action: "tasks", project: P1, items: [{ title: "Poster A", type: "Poster" }, { title: "Poster B", type: "Poster", requested_date: day(5) }, { title: "Reel two", type: "Reel", priority: "urgent" }] });
  const [R2, R3, R4] = many.refs;
  expect(many.over_quota, "past the monthly quota is flagged, not blocked").toBeGreaterThan(0);
  await A("task: one-off work", { action: "task", project: "__single", title: "Logo animation" });
  await A("task: no title", { action: "task", project: P1, title: " " }, 400);
  await A("task: a date in the past", { action: "task", project: P1, title: "Late", requested_date: day(-2) }, 400);
  await post("bob: a task in alice's project", bob, { action: "task", project: P1, title: "Not mine" }, 404);
  const st = await S("studioTask ×2", { action: "studioTask", project: P1, title: "Story pack", count: 2, names: ["Story 1", "Story 2"], confirmed_date: day(10), unit: "post", assignee: "nour@example.test", description: "Two stories" });
  const [S1, S2] = st.refs;
  await S("studioTask: done before", { action: "studioTask", project: P1, title: "Old teaser", done: true, done_date: day(-3), unit: "reel" });
  await S("studioTask: one-off", { action: "studioTask", project: "__single", client_email: ALICE, title: "One-off cut" });
  await S("studioTask: no project", { action: "studioTask", project: "p_none", title: "x" }, 404);
  await S("studioTask: no title", { action: "studioTask", project: P1, title: "" }, 400);
  await S("studioTask: done on a day to come", { action: "studioTask", project: P1, title: "x", done: true, done_date: day(2) }, 400);
  const WT = (await S("studioTask: for the client with no account", { action: "studioTask", project: PW, title: "Walk-in edit", confirmed_date: day(5) })).ref;
  await S("status: nobody to tell", { action: "status", task: WT, status: "progress" });

  // ---- one task all the way: details asked, accepted, V1, changes, V2, approved, Final, completed ----
  await S("review: look", { action: "review", task: R1, decision: "review" });
  await S("review: info without a note", { action: "review", task: R1, decision: "info" }, 400);
  await S("review: info", { action: "review", task: R1, decision: "info", note: "Please send the logo as SVG" });
  await A("reply", { action: "reply", task: R1, text: "Here it is", links: [{ label: "Logo", url: "https://example.com/logo.svg" }] });
  await A("reply: not asked", { action: "reply", task: R1, text: "again" }, 409);
  await S("review: accept without a date", { action: "review", task: R1, decision: "accept" }, 400);
  await S("review: accept", { action: "review", task: R1, decision: "accept", confirmed_date: day(8), note: "On it" });
  await S("status: progress", { action: "status", task: R1, status: "progress", note: "Editing started" });
  await S("deliver: not a link", { action: "deliver", task: R1, url: "nope" }, 400);
  const D1 = (await S("deliver V1", { action: "deliver", task: R1, url: "https://example.com/v1.mp4", title: "First cut", note: "First version", links: [{ label: "Stills", url: "https://example.com/stills" }] })).id;
  expect((await get("alice: the task", alice, "?task=" + R1)).task.status).toBe("feedback");
  await A("decide: changes, empty", { action: "decide", task: R1, deliverable: D1, decision: "changes" }, 400);
  expect((await A("decide: changes", { action: "decide", task: R1, deliverable: D1, decision: "changes", note: "Two notes. Call me on +971 50 000 0001", points: [{ t: "00:12", text: "Trim here", kind: "edit" }, { t: "0:31", text: "Louder music", kind: "ask" }, { text: "" }] })).status).toBe("revision");
  await S("pointAdd: internal", { action: "pointAdd", deliverable: D1, t: "00:20", text: "Check the grade", internal: true, kind: "note" });
  await S("point: resolved", { action: "point", deliverable: D1, index: 0, status: "resolved" });
  await S("point: done", { action: "point", deliverable: D1, index: 1, done: true });
  await S("point: no such point", { action: "point", deliverable: D1, index: 9, done: true }, 404);
  const D2 = (await S("deliver V2", { action: "deliver", task: R1, url: "https://example.com/v2.mp4" })).id;
  await A("decide: an older version", { action: "decide", task: R1, deliverable: D1, decision: "approve" }, 409);
  expect((await A("decide: approve V2", { action: "decide", task: R1, deliverable: D2, decision: "approve", note: "Great", points: [{ t: "00:05", text: "Love this", kind: "love" }] })).status).toBe("progress");
  const D3 = (await S("deliver Final", { action: "deliver", task: R1, url: "https://example.com/final.mp4", final: true, note: "Master file" })).id;
  expect((await A("decide: approve Final", { action: "decide", task: R1, deliverable: D3, decision: "approve" })).status).toBe("completed");
  const seen = await get("alice: the finished task", alice, "?task=" + R1);
  expect(seen.deliverables.flatMap(d => d.points).some(p => p.internal), "the studio's internal notes never reach the client").toBe(false);
  expect("assignee" in seen.task).toBe(false);

  // ---- dates, cancelling, rejecting, editing, moving, extras, deleting ----
  await S("accept R2", { action: "review", task: R2, decision: "accept", confirmed_date: day(6) });
  await A("dateChange", { action: "dateChange", task: R2, date: day(9), reason: "The event moved", date_at: day(9) + "T15:30:00.000Z", date_tz: "Asia/Dubai" });
  await A("dateChange: one at a time", { action: "dateChange", task: R2, date: day(10) }, 409);
  expect((await get("alice: home with a date request", alice, "")).moves.length).toBe(1);
  await S("dateDecision: yes", { action: "dateDecision", task: R2, approve: true });
  await A("dateChange: again", { action: "dateChange", task: R2, date: day(12), reason: "Once more" });
  await S("dateDecision: no", { action: "dateDecision", task: R2, approve: false, note: "The team is booked" });
  await S("dateDecision: nothing waiting", { action: "dateDecision", task: R2, approve: true }, 404);
  await S("date", { action: "date", task: R2, confirmed_date: day(11), note: "A day earlier" });
  await S("status: completed", { action: "status", task: R2, status: "completed" });
  await S("status: unknown", { action: "status", task: R2, status: "flying" }, 400);
  await A("cancel", { action: "cancel", task: R3 });
  await A("cancel: too late", { action: "cancel", task: R1 }, 409);
  await A("an unknown action, no task named", { action: "toString" }, 404);
  await A("an unknown action on a real task", { action: "valueOf", task: R1 }, 400);
  await A("nothing asked", {}, 404);
  await call("alice: a body that is not JSON", alice, "POST", "/api/work", "not json", 404);
  await A("dateChange: not a date", { action: "dateChange", task: S1, date: "soon" }, 400);
  await S("review: reject", { action: "review", task: R4, decision: "reject", note: "Outside this month's plan" });
  await S("taskEdit", { action: "taskEdit", task: S1, title: "Story one", description: "The first story", type: "Poster", priority: "urgent", assignee: "" });
  await S("taskRename", { action: "taskRename", task: S1, title: "Story 1 · final name" });
  await S("taskRename: a version", { action: "taskRename", deliverable: D1, title: "Cut one" });
  await S("taskRename: empty", { action: "taskRename", task: S1, title: " " }, 400);
  await S("taskRename: no such task", { action: "taskRename", task: "T-NONE", title: "x" }, 404);
  await S("taskRename: no such version", { action: "taskRename", deliverable: "d_none", title: "x" }, 404);
  await S("taskEdit: nothing to change", { action: "taskEdit", task: S1 });
  await S("taskEdit: an unknown priority", { action: "taskEdit", task: S1, priority: "asap" }, 400);
  await S("taskMove: a new project with no name", { action: "taskMove", task: S2, newName: " " }, 400);
  await S("taskUnit: cleared", { action: "taskUnit", task: S1, unit: "" });
  await S("taskUnit: a task of a client with no agreement", { action: "taskUnit", task: WT, unit: "post" }, 409);
  const moved = (await S("taskMove: to a new project", { action: "taskMove", task: S2, newName: "Stories" })).project;
  await S("taskMove: back", { action: "taskMove", task: S2, project: P1 });
  await S("taskMove: someone else's project", { action: "taskMove", task: S2, project: PB }, 404);
  await S("taskUnit", { action: "taskUnit", task: S1, unit: "post" });
  await S("taskExtras", { action: "taskExtras", task: S1, items: ["rush", "sub", "len"], sec: 95 });
  await post("bob: decides alice's extras", bob, { action: "extrasDecide", task: S1, decision: "accept" }, 404);
  expect((await A("extrasDecide", { action: "extrasDecide", task: S1, decision: "accept" })).state).toBe("accepted");
  await S("taskExtras: already approved", { action: "taskExtras", task: S1, items: ["rush"] }, 409);
  await S("taskDelete", { action: "taskDelete", task: S2 });
  await S("taskDelete: gone", { action: "taskDelete", task: S2 }, 404);

  // ---- the project's space: discussion, files, the brand library ----
  const c1 = (await A("comment: task", { action: "comment", task: R1, body: "Thank you, at 00:12 it is perfect", links: [{ label: "Post", url: "https://example.com/post" }] })).id;
  const c2 = (await A("comment: project", { action: "comment", scope: "project", project: P1, body: "A general note" })).id;
  await A("comment: empty", { action: "comment", task: R1, body: "" }, 400);
  await S("studioComment: task", { action: "studioComment", task: R1, body: "Noted, thank you" });
  await S("studioComment: project", { action: "studioComment", scope: "project", project: P1, body: "Welcome to your space" });
  await post("bob: comments on alice's task", bob, { action: "comment", task: R1, body: "hello" }, 404);
  await A("deleteComment", { action: "deleteComment", id: c1 });
  await S("removeComment", { action: "removeComment", id: c2 });
  await S("removeComment: gone", { action: "removeComment", id: c2 }, 404);
  const f1 = (await A("file", { action: "file", project: P1, category: "brand", title: "Logo pack", url: "https://example.com/logo.zip", note: "Second version" })).id;
  await A("file: not a link", { action: "file", project: P1, url: "ftp://x" }, 400);
  const f2 = (await S("studioFile", { action: "studioFile", project: P1, category: "document", title: "Agreement", url: "https://example.com/agreement.pdf" })).id;
  await A("deleteFile", { action: "deleteFile", id: f1 });
  await A("deleteFile: the studio's", { action: "deleteFile", id: f2 }, 404);
  await S("removeFile", { action: "removeFile", id: f2 });
  await A("brand", { action: "brand", colors: [{ name: "Night", hex: "#04061a" }, { name: "bad", hex: "blue" }], fonts: [{ name: "Manrope", use: "Titles" }], style: "Calm and precise", music: "Ambient" });
  await get("alice: brand", alice, "?view=brand");
  const R5 = (await A("task: with the brand library", { action: "task", project: P2, title: "Ramadan teaser", brand_lib: true, brief: { goal: "Teaser" } })).ref;
  await S("brandSave", { action: "brandSave", email: BOB, colors: [{ name: "Sea", hex: "#3FE0E8" }], fonts: [], style: "Bright" });
  await A("brandDel: none", { action: "brandDel", id: "b_none" }, 404);
  await S("brandAssetDel: none", { action: "brandAssetDel", id: "b_none" }, 404);
  await call("alice: brand zip", alice, "GET", "/api/work?view=brandZip", undefined, [200, 404]);

  // ---- recurring tasks ----
  const rec = await S("recurring", { action: "recurring", project_id: P1, title: "Weekly story", type: "Poster", description: "Every week", every: "week", dow: 2, due_days: 3, start: day(1) });
  await S("recurring: update", { action: "recurring", id: rec.id, project_id: P1, title: "Monthly story", every: "month", dom: 5, due_days: 4 });
  await S("recurringRun", { action: "recurringRun", id: rec.id });
  await get("alice: all tasks", alice, "?view=tasks");
  await S("recurringDelete", { action: "recurringDelete", id: rec.id });
  await S("recurringRun: gone", { action: "recurringRun", id: rec.id }, 404);

  // ---- money: what is not billed yet, credit, invoices and their payments ----
  await S("unbilled", { action: "unbilled", email: ALICE });
  await S("monthBill", { action: "monthBill", email: ALICE, month: MONTH });
  await S("carryInfo", { action: "carryInfo", email: ALICE, month: MONTH });
  await S("carrySave", { action: "carrySave", email: ALICE, month: MONTH, units: { reel: 1, post: 0 } });
  await S("carryInfo: bob has no package", { action: "carryInfo", email: BOB }, 404);
  await S("clientTerms: a price per unit", { action: "clientTerms", email: BOB, terms: { mode: "unit", cur: "AED", units: [{ id: "ep", name: "Episode", price: 200 }], extras: [] } });
  await S("clientTerms: no units", { action: "clientTerms", email: BOB, terms: { mode: "nope" } });
  await S("clientTerms: back to a price per unit", { action: "clientTerms", email: BOB, terms: { mode: "unit", cur: "AED", units: [{ id: "ep", name: "Episode", price: 200 }], extras: [] } });
  await S("studioTask: bob's finished episode", { action: "studioTask", project: PB, title: "Episode 1", done: true, done_date: day(0), unit: "ep" });
  await S("unbilled: by the unit", { action: "unbilled", email: BOB });
  await S("monthBill: by the unit", { action: "monthBill", email: BOB, month: MONTH });
  await S("monthBill: no agreement", { action: "monthBill", email: WALKIN }, 404);
  await S("carryInfo: not a package", { action: "carryInfo", email: BOB }, 404);
  await S("clientTerms: nobody", { action: "clientTerms", email: "ghost@example.test", terms: { mode: "unit", units: [{ name: "x", price: 1 }] } }, 404);
  await S("creditAdd", { action: "creditAdd", email: ALICE, amount: 200, currency: "$", method: "Bank", note: "Advance", date: day(-1) });
  await S("creditAdd: a second one", { action: "creditAdd", email: ALICE, amount: 30, method: "Cash" });
  await S("creditAdd: nothing", { action: "creditAdd", email: ALICE, amount: 0 }, 400);
  const all = await get("studio: everything", studio, "?admin=1");
  const tid = title => all.tasks.find(t => t.title === title).id;
  const I1 = (await S("invoice", { action: "invoice", client_email: ALICE, title: "November work", period: "Nov 2026", items: [{ desc: "Monthly package", qty: 1, unit: 900, group: "pkg" }, { desc: "Extra reel", qty: 2, unit: 120, project: P1 }, { desc: "" }],
    currency: "$", discount: 40, issue_date: day(-15), due_date: day(-12), note: "Thank you", send: true, credit: 150, annex: [{ k: "Monthly reels", items: [{ t: "Launch reel", d: day(-1) }, "Old teaser"] }],
    links: { tasks: [tid("Launch reel"), tid("Old teaser")], months: [MONTH], pkg: [{ month: MONTH, amount: 900, kind: "pkg" }], cover: { reel: 2, post: 1 }, extra: [{ id: "e1", name: "Bonus teaser", n: 1, st: "todo" }] } })).id;
  await S("invoice: no lines", { action: "invoice", client_email: ALICE, items: [] }, 400);
  await S("invoice: due before issue", { action: "invoice", client_email: ALICE, items: [{ desc: "x", unit: 1 }], issue_date: day(0), due_date: day(-1) }, 400);
  await S("invoicePay", { action: "invoicePay", id: I1, amount: 300, method: "Bank transfer", date: day(-2), note: "First part" });
  await S("invoicePay: too much", { action: "invoicePay", id: I1, amount: 5000 }, 400);
  await S("invoiceUnpay", { action: "invoiceUnpay", id: I1, index: 1 });
  expect((await S("invoicePay: again", { action: "invoicePay", id: I1, amount: 100, method: "Cash" })).status).toBe("overdue");
  // a payment written down wrongly (26 Dec: a bank transfer saved as PayPal) is corrected where it is: same amount, same state
  await S("invoicePayEdit", { action: "invoicePayEdit", id: I1, index: 1, method: "Bank transfer", date: day(-1), note: "By bank" });
  await S("invoicePayEdit: no method", { action: "invoicePayEdit", id: I1, index: 1, method: "" }, 400);
  await S("invoicePayEdit: prepaid credit", { action: "invoicePayEdit", id: I1, index: 0, method: "Cash" }, 409);
  await S("invoicePayEdit: no such payment", { action: "invoicePayEdit", id: I1, index: 9, method: "Cash" }, 404);
  const fixed = (await get("studio: the corrected payment", studio, "?admin=1&view=billing")).invoices.find(i => i.id === I1);
  expect(fixed.payments[1]).toMatchObject({ amount: 100, method: "Bank transfer", date: day(-1), note: "By bank" }); expect(fixed.paid).toBe(250);
  await S("invoiceRemind", { action: "invoiceRemind", id: I1 });
  await S("invoiceSend", { action: "invoiceSend", id: I1 });
  await S("invoiceCover: list", { action: "invoiceCover", id: I1 });
  await S("invoiceCover: change", { action: "invoiceCover", id: I1, add: [tid("Poster A")], remove: [tid("Old teaser")], extra: [{ name: "Bonus teaser", n: 2, st: "wip" }] });
  // an item beside the package units is added as a task, linked to the invoice (7 Dec); it keeps that task through a whole-list save,
  // a tap on its state moves the task, and a deleted draft takes back the tasks its items made
  const bonus = (await get("studio: the item's task", studio, "?admin=1")).tasks.filter(t => t.title === "Bonus teaser");
  expect(bonus.length).toBe(1); expect(bonus[0].invoice_id).toBe(I1); expect(bonus[0].status).toBe("review");
  await S("invoiceCover: the item done", { action: "invoiceCover", id: I1, xst: { id: "x1", st: "done" } });
  await S("invoiceCover: no such item", { action: "invoiceCover", id: I1, xst: { id: "zz", st: "done" } }, 400);
  expect((await get("studio: the task done", studio, "?admin=1")).tasks.find(t => t.title === "Bonus teaser").status).toBe("completed");
  const IX = (await S("invoice: a draft with items", { action: "invoice", client_email: ALICE, items: [{ desc: "Promos", qty: 1, unit: 50 }], links: { extra: [{ name: "Promo on its own", n: 2, st: "todo" }, { name: "Linked one", n: 1, st: "todo", task: tid("Poster A"), auto: 1 }] } })).id;
  expect((await get("studio: two promo tasks", studio, "?admin=1")).tasks.filter(t => /^Promo on its own [12]$/.test(t.title) && t.invoice_id === IX).length).toBe(2);
  await S("invoiceDelete: the draft and its items' tasks", { action: "invoiceDelete", id: IX });
  const after = (await get("studio: the promo tasks gone", studio, "?admin=1")).tasks;
  expect(after.filter(t => /^Promo on its own/.test(t.title)).length).toBe(0); expect(after.some(t => t.title === "Poster A")).toBe(true);
  await S("invoice: edit", { action: "invoice", id: I1, client_email: ALICE, title: "November work", period: "Nov 2026", items: [{ desc: "Monthly package", qty: 1, unit: 900, group: "pkg" }, { desc: "Extra reel", qty: 2, unit: 120, project: P1 }], currency: "$", discount: 50,
    issue_date: day(-15), due_date: day(-12), note: "Thank you", no: "INV-E2E-1" });
  await S("invoiceDelete: sent", { action: "invoiceDelete", id: I1 }, 409);
  const I2 = (await S("invoice: a draft", { action: "invoice", client_email: ALICE, title: "Draft", items: [{ desc: "Poster", qty: 3, unit: 40, project: P1 }, { desc: "Teaser", qty: 1, unit: 60, project: P2 }], due_date: day(20) })).id;
  await S("invoiceStatus: cancelled", { action: "invoiceStatus", id: I2, status: "cancelled" });
  await S("invoicePay: a cancelled one", { action: "invoicePay", id: I2, amount: 10 }, 409);
  await S("invoiceStatus: reopen", { action: "invoiceStatus", id: I2, status: "reopen" });
  await S("invoiceDelete", { action: "invoiceDelete", id: I2 });
  const I3 = (await S("invoice: paid on the spot", { action: "invoice", client_email: ALICE, title: "Small job", items: [{ desc: "Cut-down", qty: 1, unit: 80 }], due_date: day(2), send: true, received: { method: "Cash", date: day(0) }, scope: "all" })).id;
  await S("invoiceStatus: refunded", { action: "invoiceStatus", id: I3, status: "refunded", amount: 30 });
  await S("invoiceStatus: reopen a refund", { action: "invoiceStatus", id: I3, status: "reopen" });
  const I4 = (await S("invoice: long overdue", { action: "invoice", client_email: ALICE, title: "October rest", items: [{ desc: "Late item", qty: 1, unit: 75 }], issue_date: day(-20), due_date: day(-12), send: true })).id;
  const IW = (await S("invoice: a client with no account", { action: "invoice", client_email: WALKIN, title: "Walk-in", items: [{ desc: "Edit", qty: 1, unit: 150, project: PW }], send: true })).id;
  await S("invoice: edit and send", { action: "invoice", id: IW, client_email: WALKIN, title: "Walk-in", items: [{ desc: "Edit", qty: 1, unit: 160, project: PW }], send: true });
  await S("invoice: nobody", { action: "invoice", client_email: "ghost@example.test", items: [{ desc: "x", unit: 1 }] }, 404);
  await S("invoice: edit one that is not there", { action: "invoice", id: "i_none", client_email: ALICE, items: [{ desc: "x", unit: 1 }] }, 404);
  await S("invoiceStatus: nothing to refund", { action: "invoiceStatus", id: IW, status: "refunded" }, 409);
  await S("invoiceStatus: unknown", { action: "invoiceStatus", id: IW, status: "framed" }, 400);
  await S("invoiceUnpay: no such payment", { action: "invoiceUnpay", id: IW, index: 3 }, 404);
  await S("invoicePay: no such invoice", { action: "invoicePay", id: "i_none", amount: 1 }, 404);
  const imp = await S("invoiceImportRead", { action: "invoiceImportRead", name: "old.pdf", data: PDF });
  await S("invoiceImportRead: not a pdf", { action: "invoiceImportRead", name: "x.pdf", data: Buffer.from("hello").toString("base64") }, 400);
  const I5 = (await S("invoice: imported", { action: "invoice", client_email: ALICE, title: "Before the workspace", items: [{ desc: "Old work", qty: 1, unit: 500 }], issue_date: day(-40), imported: { key: imp.key, no: "OLD-77" }, received: { method: "Transfer", date: day(-39) } })).id;
  await S("invoice: the same old number", { action: "invoice", client_email: ALICE, items: [{ desc: "Old work", unit: 1 }], imported: { key: imp.key, no: "OLD-77" } }, 409);
  const bills = await get("alice: invoices", alice, "?view=invoices");
  expect(bills.invoices.map(i => i.no).sort()).toEqual(expect.arrayContaining(["INV-E2E-1", "OLD-77"]));
  expect(bills.invoices.some(i => i.id === I2), "a deleted draft is gone").toBe(false);
  await get("alice: invoice page", alice, "?invoiceDoc=" + I1);
  await get("alice: imported pdf", alice, "?invoicePdf=" + I5);
  await get("bob: alice's invoice", bob, "?invoiceDoc=" + I1, 404);
  await get("studio: billing", studio, "?admin=1&view=billing");
  await get("studio: invoice page, english", studio, "?admin=1&invoiceDoc=" + I1 + "&lang=en");
  await get("studio: the kept pdf", studio, "?admin=1&importPdf=" + imp.key);
  await get("studio: the kept pdf, by its invoice", studio, "?admin=1&invoicePdf=" + I5);
  await get("studio: no pdf for an invoice made here", studio, "?admin=1&invoicePdf=" + I1, 404);
  await get("alice: no pdf for an invoice made here", alice, "?invoicePdf=" + I1, 404);
  await get("studio: no such invoice page", studio, "?admin=1&invoiceDoc=i_none", 404);
  await get("studio: the profile of a client with no account", studio, "?admin=1&profile=" + WALKIN);
  await S("clientAvatar", { action: "clientAvatar", email: ALICE, data: PNG });
  await S("clientAvatar: not an image", { action: "clientAvatar", email: ALICE, data: "data:image/png;base64,aGVsbG8=" }, 400);
  await S("clientAvatar: removed", { action: "clientAvatar", email: ALICE, data: null });
  await S("clientAvatar: a record with no account", { action: "clientAvatar", email: WALKIN, data: PNG });
  await S("clientAvatar: nobody", { action: "clientAvatar", email: "ghost@example.test", data: PNG }, 404);
  const prof = await get("studio: profile", studio, "?admin=1&profile=" + ALICE);
  await S("creditDel", { action: "creditDel", id: prof.credits.find(c => c.amount === 30).id });
  await S("creditDel: gone", { action: "creditDel", id: "cr_none" }, 404);
  await S("unbilled: after the invoices", { action: "unbilled", email: ALICE });
  await S("invoicesPurge: preview only", { action: "invoicesPurge" });

  // ---- reports: the month's, and the period report on the client's rhythm ----
  await get("studio: month report", studio, "?admin=1&report=" + P1 + "&month=" + MONTH);
  await get("studio: month report page", studio, "?admin=1&reportDoc=" + P1 + "&month=" + MONTH + "&lang=en");
  await get("alice: month report", alice, "?report=" + P1 + "&month=" + MONTH);
  await get("alice: month report page", alice, "?reportDoc=" + P1);
  await get("bob: alice's report", bob, "?report=" + P1, 404);
  await get("studio: this month's report, by default", studio, "?admin=1&report=" + P1);
  await get("studio: no such project to report on", studio, "?admin=1&report=p_none", 404);
  await S("sendReport: no such project", { action: "sendReport", project: "p_none" }, 404);
  await S("sendReport", { action: "sendReport", project: P1, month: MONTH });
  await S("reportCfgSave", { action: "reportCfgSave", email: ALICE, every: 7, dow: 1, mode: "ask", projects: [P1, P2], inc: { done: 1, nums: 1, waiting: 1, next: 1, money: 1 } });
  await S("reportCfgGet", { action: "reportCfgGet", email: ALICE });
  await S("reportCfgGet: nothing set", { action: "reportCfgGet", email: BOB });
  await S("reportSend: none", { action: "reportSend", id: "r_none" }, 404);
  await S("reportBuild: backwards", { action: "reportBuild", email: ALICE, from: day(0), to: day(-3) }, 400);
  const RID = (await S("reportBuild", { action: "reportBuild", email: ALICE, from: day(-30), to: day(0) })).id;
  await get("studio: period report page", studio, "?admin=1&creportDoc=" + RID);
  await get("alice: not sent yet", alice, "?creportDoc=" + RID, 404);
  await S("notifyPreview: period report", { action: "notifyPreview", kind: "periodReport", creport: RID, note: "A line from us" });
  await S("reportSend", { action: "reportSend", id: RID });
  await expect.poll(async () => (await (await alice.api.get("/api/work?view=reports")).json()).reports.length, { message: "the sent report reaches the client" }).toBe(1);
  await get("alice: reports", alice, "?view=reports");
  await get("alice: period report page", alice, "?creportDoc=" + RID);

  // ---- what the client is told: in the workspace, by their own choices; what the studio sees of it ----
  const notes = await get("alice: notifications", alice, "?view=notifications");
  expect(notes.items.length, "every decision of the studio reached the client").toBeGreaterThan(8);
  await get("alice: unread", alice, "?view=unread");
  await A("read: some", { action: "read", ids: notes.items.slice(0, 2).map(n => n.id) });
  await A("read: all", { action: "read", all: true });
  expect((await get("alice: nothing unread", alice, "?view=unread")).unread).toBe(0);
  await A("prefs", { action: "prefs", email_cats: { comments: false, billing: false }, push_cats: { projects: false }, wa_consent: true, wa_phone: "+971 50 000 0001" });
  await A("prefs: a bad number", { action: "prefs", wa_consent: true, wa_phone: "12" }, 400);
  await A("prefs: consent withdrawn", { action: "prefs", wa_consent: false });
  await get("alice: prefs", alice, "?view=prefs");
  await A("tip", { action: "tip", k: "welcome" });
  await A("tip: unknown", { action: "tip", k: "nope" }, 400);
  await A("pushSub: not a push service", { action: "pushSub", sub: { endpoint: "https://evil.example/push", keys: { p256dh: "x", auth: "y" } } }, 400);
  await A("pushSub", { action: "pushSub", sub: { endpoint: DEVICE, keys: { p256dh: "B" + "A".repeat(86), auth: "A".repeat(22) } } });
  expect((await get("alice: prefs with a device", alice, "?view=prefs")).push.devices).toBe(1);
  await A("pushUnsub: that device", { action: "pushUnsub", endpoint: DEVICE });
  await A("pushUnsub", { action: "pushUnsub", endpoint: "https://fcm.googleapis.com/none" });
  await A("pushTest: no device", { action: "pushTest" }, 409);
  await A("tgTest: not linked", { action: "tgTest" }, 409);
  await A("tgLink: the bot is off", { action: "tgLink" }, 409);
  await A("tgUnlink", { action: "tgUnlink" });
  await S("tgSetup: no token", { action: "tgSetup" }, 409);
  await call("telegram hook without its secret", nobody, "POST", "/api/work?tg=hook", { message: { chat: { id: 1 }, text: "/stop" } }, 401);
  await S("waConfig", { action: "waConfig", enabled: true, template: "Eyeblink_Update!", langAr: "ar", langEn: "en_US", button: true, version: "v21.0" });
  await S("waTest", { action: "waTest", phone: "+971500000001", lang: "en" });
  await S("waTest: a bad number", { action: "waTest", phone: "1" }, 400);
  // a message kept for later, then sent now; another one, cancelled
  await S("accept R5, told in two days", { action: "review", task: R5, decision: "accept", confirmed_date: day(14), note: "Booked", notify: { ch: { email: true, push: false, wa: false }, at: new Date(Date.now() + 2 * 864e5).toISOString(), note: "A personal line" } });
  let box = await get("studio: notifications", studio, "?admin=1&view=notify");
  expect(box.scheduled.length).toBe(1);
  await S("scheduledNow", { action: "scheduledNow", id: box.scheduled[0].id });
  await S("progress R5, told in three days", { action: "status", task: R5, status: "progress", notify: { ch: { email: true }, at: new Date(Date.now() + 3 * 864e5).toISOString() } });
  box = await get("studio: notifications, one waiting", studio, "?admin=1&view=notify");
  await S("scheduledCancel", { action: "scheduledCancel", id: box.scheduled[0].id });
  await S("scheduledNow: cancelled", { action: "scheduledNow", id: box.scheduled[0].id }, 404);
  await get("studio: the e-mail log", studio, "?admin=1&view=notify&channel=email&status=skipped");
  await S("logView", { action: "logView", id: box.log.find(l => l.view).id });
  await S("logView: none", { action: "logView", id: 999999 }, 404);
  await S("retryNotif", { action: "retryNotif", id: box.log[0].id }, [200]);
  await S("retryNotif: none", { action: "retryNotif", id: 999999 }, 404);
  await S("studioRead: some", { action: "studioRead", ids: box.inbox.slice(0, 2).map(n => n.id) });
  await S("studioRead: all", { action: "studioRead", all: true });
  // the send sheet: what a message will look like before it goes
  await S("notifyPreview: a delivery", { action: "notifyPreview", kind: "deliver", ref: R5, final: true, note: "The master file" });
  await S("notifyPreview: an acceptance", { action: "notifyPreview", kind: "accept", ref: R5, over: { status: "accepted", confirmed_date: day(3) } });
  await S("notifyPreview: a month report", { action: "notifyPreview", kind: "report", project: P1, month: MONTH });
  await S("notifyPreview: a file", { action: "notifyPreview", kind: "file", project: P1, file: "Logo pack" });
  await S("notifyPreview: an invoice", { action: "notifyPreview", kind: "invoice", invoice: I1 });
  await S("notifyPreview: a payment", { action: "notifyPreview", kind: "invoicePaid", invoice: I3 });
  await S("notifyPreview: an invoice not saved yet", { action: "notifyPreview", kind: "invoice", client: ALICE, draft: { title: "Draft", items: [{ desc: "Poster", qty: 2, unit: 40, project: P1 }], currency: "$", discount: 5, credit: 10, issue_date: day(0), due_date: day(10), annex: [], links: {} } });
  await S("notifyPreview: a task not saved yet", { action: "notifyPreview", kind: "added", client: ALICE, title: "A new thing", date: day(4), name: "Monthly reels", pid: P1, count: 3 });
  await S("notifyPreview: nobody", { action: "notifyPreview", kind: "accept", client: "ghost@example.test", title: "x" });
  await S("notifyPreview: a client with no account", { action: "notifyPreview", kind: "accept", ref: WT });
  await S("notifyPreview: no such task", { action: "notifyPreview", kind: "accept", ref: "T-NONE" }, 404);
  await S("notifyPreview: a comment in a project", { action: "notifyPreview", kind: "comment", project: P1, note: "A note" });
  await S("notifyPreview: nothing", { action: "notifyPreview", kind: "accept" }, 400);
  for (const kind of KINDS) for (const lang of ["ar", "en"]) await S("tplPreview " + kind + " " + lang, { action: "tplPreview", kind, lang }, [200, 400]);
  // the automatic rules: a reminder after the due date goes by itself, the last follow-up waits for a yes
  await S("review R4 again: info", { action: "review", task: R4, decision: "info", note: "Which format?" });
  const D5 = (await S("deliver on R5, unanswered", { action: "deliver", task: R5, url: "https://example.com/teaser-v1.mp4" })).id;
  await A("decide: neither a yes nor changes", { action: "decide", task: R5, deliverable: D5, decision: "maybe" }, 400);
  await A("reply: empty", { action: "reply", task: R4, text: "" }, 400);
  await S("rulesGet", { action: "rulesGet" });
  await S("rulesSave", { action: "rulesSave", rules: { review: { mode: "auto", days: 0 }, info: { mode: "auto", days: 0 }, invSoon: { mode: "off", days: 3 } }, quiet: { from: 9, to: 20, fri: false }, digest: { time: "08:00", skipEmpty: false } });
  const run = await S("rulesRun", { action: "rulesRun" });
  expect(run.sent, "the overdue invoice was reminded; the follow-ups wait to be asked").toEqual(expect.arrayContaining(["invDue:" + I4, "invFollow:ask"]));
  await S("rulesRun: nothing twice", { action: "rulesRun" });
  box = await get("studio: notifications, two to approve", studio, "?admin=1&view=notify");
  expect(box.pending.length).toBe(2);
  await S("notifyPreview: a waiting follow-up", { action: "notifyPreview", kind: "invoiceFollow", pending: box.pending[0].id });
  await S("pendingSend", { action: "pendingSend", id: box.pending[0].id });
  await S("pendingSkip", { action: "pendingSkip", id: box.pending[1].id });
  await S("pendingSend: already answered", { action: "pendingSend", id: box.pending[0].id }, 404);
  await S("digestPreview", { action: "digestPreview" });
  await S("digestNow", { action: "digestNow" });

  // ---- the studio's views ----
  for (const [name, q] of [["completed", "&status=completed"], ["one client", "&client=" + ALICE], ["one project", "&project=" + P1], ["one task", "&task=" + R1], ["numbers", "&view=reports"], ["clients", "&view=clients"], ["a profile", "&profile=" + ALICE],
    ["a space", "&space=" + P1], ["notifications", "&view=notify"]]) await get("studio: " + name, studio, "?admin=1" + q);
  await get("studio: no such profile", studio, "?admin=1&profile=ghost@example.test", 404);
  await get("studio: no such space", studio, "?admin=1&space=p_none", 404);
  // a request that names two things: the first in the route's order answers
  expect("invoices" in (await get("studio: billing before a profile", studio, "?admin=1&view=billing&profile=" + ALICE))).toBe(true);
  await call("studio: a brand zip before the clients list", studio, "GET", "/api/work?admin=1&view=clients&brandZip=" + ALICE);
  expect("clients" in (await get("studio: the clients list before a profile", studio, "?admin=1&view=clients&profile=" + ALICE))).toBe(true);
  expect("inbox" in (await get("studio: notifications before a space", studio, "?admin=1&view=notify&space=" + P1))).toBe(true);
  expect("recurring" in (await get("studio: a space before a month report", studio, "?admin=1&space=" + P1 + "&report=" + P1))).toBe(true);
  expect("tasks" in (await get("studio: an unknown view is the board", studio, "?admin=1&view=nope&status=bogus&task=T-NONE"))).toBe(true);
  await call("studio: brand zip", studio, "GET", "/api/work?admin=1&brandZip=" + BOB, undefined, [200, 404]);
  await get("the studio's views, from nobody", nobody, "?admin=1&view=billing", 401);

  // ---- alice's views, and bob who sees nothing of hers ----
  const home = await get("alice: home", alice, "");
  expect(home.projects.map(p => p.id)).toEqual(expect.arrayContaining([P1, P2, P3]));
  expect(home.projects.some(p => "terms" in p || "carry" in p), "the raw agreement never reaches the client").toBe(false);
  expect(JSON.stringify(home.agreement), "nor does the package price").not.toContain("900");
  await get("alice: a project", alice, "?project=" + P1);
  expect("report" in (await get("alice: a month report before the reports list", alice, "?report=" + P1 + "&view=reports"))).toBe(true);
  expect("invoices" in (await get("alice: invoices before a project", alice, "?view=invoices&project=" + P1))).toBe(true);
  expect("project" in (await get("alice: a project before a task", alice, "?project=" + P1 + "&task=" + R1))).toBe(true);
  expect("unread" in (await get("alice: unread before everything", alice, "?view=unread&project=" + P1 + "&task=" + R1))).toBe(true);
  expect("counts" in (await get("alice: an unknown view is the home", alice, "?view=nope"))).toBe(true);
  await get("alice: no such project", alice, "?project=p_none", 404);
  await get("alice: no such invoice page", alice, "?invoiceDoc=i_none", 404);
  await get("bob: alice's project", bob, "?project=" + P1, 404);
  await get("bob: alice's task", bob, "?task=" + R1, 404);
  await post("bob: approves alice's version", bob, { action: "decide", task: R1, deliverable: D3, decision: "approve" }, 404);
  const bobHome = await get("bob: home", bob, "");
  expect(bobHome.projects.map(p => p.id)).toEqual([PB]);
  await A("an action nobody knows", { action: "selfDestruct" }, [400, 404]);

  // ---- the clean-up: counted first, archived, then removed for good ----
  await S("purgePreview: a client", { action: "purgePreview", email: BOB });
  await S("purgePreview: a project", { action: "purgePreview", project: PB });
  await S("projectPurge: archive", { action: "projectPurge", id: P3, mode: "archive" });
  await S("projectPurge: not confirmed", { action: "projectPurge", id: moved }, 400);
  await S("projectPurge: no such project", { action: "projectPurge", id: "p_none" }, 404);
  await S("clientArchive: no such client", { action: "clientArchive", email: "ghost@example.test" }, 404);
  await S("projectPurge", { action: "projectPurge", id: moved, confirm: true });
  await S("clientArchive", { action: "clientArchive", email: BOB });
  await S("clientArchive: back", { action: "clientArchive", email: BOB, archive: false });
  await S("clientPurge: not confirmed", { action: "clientPurge", emails: [BOB] }, 400);
  await S("clientPurge", { action: "clientPurge", emails: [BOB, WALKIN], confirm: true });
  await get("bob: gone", bob, "", 401);
  await get("studio: clients, after", studio, "?admin=1&view=clients");
  expect((await get("alice: still there", alice, "")).projects.length).toBeGreaterThan(1);
  // a clean start for billing: counted first, then every invoice goes (the numbering starts again)
  await S("invoicesPurge", { action: "invoicesPurge", confirm: true });
  expect((await get("alice: no invoices after the purge", alice, "?view=invoices")).invoices.length).toBe(0);

  if (RECORD) writeFileSync(RECORD, JSON.stringify(REC, null, 1));
  await Promise.all([aliceCtx.close(), bobCtx.close()]);
});
