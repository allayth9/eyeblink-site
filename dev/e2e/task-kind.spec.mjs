// A package of carousels with single posters outside it (26 Dec): the client picks either by name, only the carousel uses the balance,
// and a finished poster waits in the invoice form with one-off work for the studio to value. A task sent under the wrong project or as
// the wrong kind is put right on its page in the panel, and a renamed unit takes its tasks along.
import { test, expect } from "@playwright/test";
import { ADMIN_PASSWORD } from "../playwright.config.mjs";

const EM = `kind.${Date.now()}@example.test`;

test("a poster outside a package of carousels, and a task put right in the panel", async ({ browser }) => {
  test.setTimeout(90_000);
  // its own address: security.spec.mjs, run before it, uses up and locks the shared one on purpose
  const from = { "cf-connecting-ip": "192.0.2.26" }, client = await browser.newContext({ viewport: { width: 1366, height: 860 }, extraHTTPHeaders: from }), studio = await browser.newContext({ extraHTTPHeaders: { ...from, authorization: "Bearer " + ADMIN_PASSWORD } });
  const post = async (data, want = 200, who = studio) => { const r = await who.request.post("/api/work", { data }), j = await r.json(); expect(r.status(), data.action + " " + JSON.stringify(j)).toBe(want); return j; };
  const terms = (...U) => post({ action: "clientTerms", email: EM, terms: { mode: "package", price: 550, cur: "$", units: [{ id: "u1", name: "فيديو", inc: 12, price: 40 }, ...U] } });
  expect((await client.request.post("/api/account", { data: { action: "register", name: "Kind", email: EM, password: "e2e-pass-123456" } })).status()).toBe(200);
  expect((await studio.request.post("/api/access", { data: { action: "setRole", email: EM, role: "client" } })).status()).toBe(200);
  await terms({ id: "u2", name: "بوستر", inc: 5, price: 15 });
  const show = (await post({ action: "project", client_email: EM, name: "برنامج", type: "program", in_pkg: true })).id, posters = (await post({ action: "project", client_email: EM, name: "بوسترات", type: "design", in_pkg: true })).id;
  const task = async ref => (await (await client.request.get("/api/work?task=" + ref)).json()).task, used = async () => (await (await client.request.get("/api/work?view=dash")).json()).agreement.used;

  // the package put right: the five are carousels (their tasks follow the name), and a poster is outside it
  const old = (await post({ action: "tasks", project: show, items: [{ title: "قديم", type: "بوستر" }] }, 200, client)).refs[0];
  await terms({ id: "u2", name: "كاروسيل", inc: 5, price: 15 }, { id: "u3", name: "بوستر", inc: 0, price: 0 });
  expect([(await task(old)).type, (await task(old)).unit]).toEqual(["كاروسيل", "u2"]);

  // the client: both by name, one from the balance
  const page = await client.newPage(), errs = []; page.on("pageerror", e => errs.push(e.message));
  await page.goto("/workspace#w/new/" + show); const W = page.locator("#ntw"), add = async (kind, title) => { await W.locator(".ow-ads label", { hasText: kind }).click(); await W.locator("[data-next]").click(); await W.locator("[data-f=title]").fill(title); await W.locator("[data-next]").click(); };
  await expect(W.locator(".ow-ads label")).toHaveText(["فيديو0 / 12", "كاروسيل1 / 5", "بوسترخارج الباقة", "أخرى"]);
  await add("كاروسيل", "تعريف الموقع"); await W.locator("[data-add]").click(); await add("بوستر", "إعلان");
  await W.locator("[data-send]").click(); await expect(W.locator(".ow-done h3")).toHaveText("وصلت مهامك");
  const T = (await (await client.request.get("/api/work?project=" + show)).json()).tasks, by = t => { const x = T.find(k => k.title === t); return [x.type, x.unit || null]; };
  expect([by("تعريف الموقع"), by("إعلان")]).toEqual([["كاروسيل", "u2"], ["بوستر", null]]); expect(await used()).toEqual({ u2: 2 });
  const ad = T.find(t => t.title === "إعلان").ref;

  // the panel: its project and its kind, on its page
  const panel = await (await browser.newContext({ extraHTTPHeaders: from })).newPage(); panel.on("pageerror", e => errs.push(e.message)); await panel.goto("/admin/tasks/" + ad);
  await panel.locator('input[type="password"]:visible').fill(ADMIN_PASSWORD); await panel.keyboard.press("Enter");
  const P = panel.locator("[data-wmove]"), K = panel.locator("[data-wunit]"); await expect(P).toHaveValue(show); await expect(K).toHaveValue("u3");
  await P.selectOption(posters); await expect.poll(async () => (await task(ad)).project_id).toBe(posters); await expect(P).toHaveValue(posters);
  await K.selectOption("u2"); await expect.poll(async () => (await task(ad)).type).toBe("كاروسيل"); await expect.poll(used).toEqual({ u2: 3 }); await expect(K).toHaveValue("u2");
  // the page's own reload after this change arrives while the new project's name is being typed: the field stays
  await panel.route(/work\?admin=1&task=/, async r => { await new Promise(f => setTimeout(f, 700)); await r.continue(); }, { times: 1 }); const back = panel.waitForResponse(/work\?admin=1&task=/);
  await K.selectOption("u3"); await expect.poll(async () => (await task(ad)).type).toBe("بوستر"); await expect.poll(used).toEqual({ u2: 2 });
  await P.selectOption(""); await (await back).finished(); await panel.waitForTimeout(150); await panel.locator("[data-wmvs]").click({ timeout: 5000 }); await panel.locator(".wmv-f input").fill("إطلاق الموقع"); await panel.locator("[data-wmvs]").click();
  await expect.poll(async () => (await task(ad)).project_name).toBe("إطلاق الموقع"); await expect(P.locator("option:checked")).toHaveText("إطلاق الموقع"); await expect(K).toHaveValue("u3");

  // finished, a poster waits for the studio's own valuation; a carousel is the package's
  const day = new Date().toISOString().slice(0, 10), mk = (unit, title) => post({ action: "studioTask", project: posters, client_email: EM, title, unit, done: true, done_date: day });
  await mk("u3", "بوستر جاهز"); await mk("u2", "كاروسيل جاهز"); const owe = await post({ action: "unbilled", email: EM });
  expect(owe.others.map(x => [x.title, x.type])).toEqual([["بوستر جاهز", "بوستر"]]); expect(owe.pkgTasks.filter(x => x.done).map(x => x.title)).toEqual(["كاروسيل جاهز"]);
  expect((await post({ action: "carryInfo", email: EM })).units.map(u => u.name)).toEqual(["فيديو", "كاروسيل"]);
  expect(errs, "page errors").toEqual([]);
});
