// Eyeblink Digital in the panel's requests (2 Dec): a request from the site's digital window keeps its answers as fields and shows
// as a card (the idea without the brief's lines, what it needs, its languages, budget, date, references, the client's file), tagged
// in the list and found by its filter; the studio attaches its own file (internal: the client of the request cannot open it) and
// removes it through the panel's confirm window; «فرصة جديدة» on EYEBLINK DIGITAL asks the same questions and takes a link and a file; deleting a request
// deletes its files. On the local copy, with its own account and requests.
import { test, expect } from "@playwright/test";
import { ADMIN_PASSWORD } from "../playwright.config.mjs";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n%e2e\n");
const stamp = Date.now();

test("a digital request in the panel: its card, tag and filter, the studio's own files, and one added by hand", async ({ browser }) => {
  const client = await browser.newContext(), studio = await browser.newContext();
  expect((await client.request.post("/api/account", { data: { action: "register", name: "dg", email: `dg.${stamp}@example.test`, password: "e2e-pass-123456" } })).status()).toBe(200);

  // the site's window: the idea, then its answers as words in the brief, and the same answers as fields
  const idea = "E2E: a clinic site with bookings";
  const sent = await client.request.post("/api/orders", { data: { package: "d-site", packageName: "موقع شركة", total: "عند التواصل", addons: ["لوحة تحكم بالمحتوى"],
    details: idea + "\n\nالميزات: لوحة تحكم بالمحتوى\nاللغات: العربية، الإنجليزية", link: "https://clinic.example", deadline: "2027-01-15",
    digital: { idea, needs: ["لوحة تحكم بالمحتوى"], langs: ["العربية", "الإنجليزية"], budget: "1,000 إلى 3,000$", links: ["https://clinic.example"] } } });
  expect(sent.status()).toBe(200);
  const { code } = await sent.json();
  const up = await client.request.post("/api/files", { headers: { "content-type": "image/png", "x-code": code, "x-filename": "logo.png" }, data: PNG });
  const theirs = (await up.json()).file;
  expect((await client.request.post("/api/thread", { data: { code, text: "مراجع وملفات أرفقتها مع الطلب", files: [theirs] } })).status()).toBe(200);

  const panel = await studio.newPage(), errors = [];
  panel.on("pageerror", e => errors.push(e.message));
  await panel.goto("/admin/orders");
  await panel.locator('input[type="password"]:visible').fill(ADMIN_PASSWORD);
  await panel.keyboard.press("Enter");
  const row = panel.locator(".orow", { hasText: code });
  await expect(row).toBeVisible({ timeout: 15_000 });
  await expect(row.locator(".dgt"), "tagged in the list").toHaveText("EYEBLINK DIGITAL");
  await row.click();
  const card = panel.locator(".odetail .dgx");
  await expect(card).toBeVisible();
  await expect(card.locator(".dgx-p"), "the idea alone, not the brief's lines").toHaveText(idea);
  await expect(card.locator(".dgx-r", { hasText: "ماذا يحتاج المشروع" }).locator(".dgc")).toHaveText(["لوحة تحكم بالمحتوى"]);
  await expect(card).toContainText("العربية، الإنجليزية");
  await expect(card).toContainText("1,000 إلى 3,000$");
  await expect(card).toContainText("السعر عند التواصل");
  await expect(card.locator('a.dgc[href="https://clinic.example"]')).toHaveText("clinic.example");
  await expect(card.locator(".dgf:not(.own)"), "the client's file").toHaveCount(1);
  // file links open the file, also from the request's own address (/admin/orders/<code>): the card's and the conversation's
  const at = sel => panel.locator(sel).first().getAttribute("href").then(h => new URL(h, panel.url()).pathname);
  expect(await at(".odetail .dgf:not(.own) a")).toBe(theirs.url);
  expect(await at(".odetail .athread a")).toBe(theirs.url);
  await expect(panel.locator(".odetail pre"), "no brief as raw text beside the card").toHaveCount(0);

  // the filter: digital requests only
  await panel.click('[data-ofilter="digital"]');
  const rows = await panel.locator(".olist .orow").count();
  expect(rows).toBeGreaterThan(0);
  expect(await panel.locator(".olist .orow .dgt").count()).toBe(rows);
  await panel.click('[data-ofilter="all"]');
  await panel.locator(".orow", { hasText: code }).click();

  // the studio's own file: shown as internal, the studio opens it, the client who owns the request does not
  await panel.locator(".odetail [data-ofup]").setInputFiles([{ name: "scope.pdf", mimeType: "application/pdf", buffer: PDF }]);
  const own = panel.locator(".odetail .dgf.own");
  await expect(own).toHaveCount(1, { timeout: 10_000 });
  await expect(own).toContainText("داخلي");
  const url = new URL(await own.locator("a").getAttribute("href"), panel.url()).pathname;
  expect(url).toMatch(/^\/api\/files\//);
  expect((await studio.request.get(url)).status()).toBe(200);
  expect((await client.request.get(url)).status(), "internal: not for the client").toBe(404);
  expect((await client.request.get(theirs.url)).status(), "the client's own file stays theirs").toBe(200);
  const mine = (await (await client.request.get("/api/thread?code=" + code)).json()).order;
  expect(mine.studioFiles, "the client's view of the request leaves the studio's files out").toBeUndefined();
  // removed through the panel's own confirm window (named by the file), and deleted
  await own.locator(".dgf-x").click();
  await expect(panel.locator(".cfm-ov h4")).toHaveText("حذف «scope.pdf»");
  await panel.locator(".cfm-ov [data-cfok]").click();
  await expect(panel.locator(".odetail .dgf.own")).toHaveCount(0);
  expect((await studio.request.get(url)).status()).toBe(404);

  // «فرصة جديدة» on EYEBLINK DIGITAL
  const name = "E2E مدار " + stamp;
  await panel.click("[data-oppnew]");
  await panel.click('[data-oppmode="digital"]');
  const f = panel.locator("#oppForm");
  await expect(f.locator("[data-vonly]")).toBeHidden();
  await expect(f.locator('[type="submit"]')).toHaveText("إضافة الطلب");
  await f.locator('input[name="name"]').fill(name);
  await f.locator("[data-dpkg]").selectOption("d-app");
  await expect(f.locator("[data-dneeds] input"), "the app's own needs").toHaveCount(6);
  await f.locator('[data-dneeds] input').nth(0).check();
  await f.locator('input[name="dlang"]').nth(0).check(); await f.locator('input[name="dlang"]').nth(1).check();
  await f.locator('input[name="dbud"]').nth(1).check(); await f.locator('input[name="dbud"]').nth(3).check();
  await expect(f.locator('input[name="dbud"]:checked'), "one budget at most").toHaveCount(1);
  await f.locator('input[name="deadline"]').evaluate(el => { el.value = "2027-02-15"; });
  await f.locator('textarea[name="details"]').fill("تطبيق توصيل بحسابات للعملاء والمناديب");
  await f.locator("[data-dlink]").fill("madar.example");
  await f.locator("[data-dlink]").press("Enter");
  await expect(panel.locator("#oppForm"), "Enter adds a link, it does not send").toBeVisible();
  await f.locator("[data-oppfile]").setInputFiles([{ name: "brief.pdf", mimeType: "application/pdf", buffer: PDF }, { name: "brand.ai", mimeType: "application/postscript", buffer: Buffer.from("%!PS") }]);
  await expect(f.locator(".dgrefs .dgc"), "the link and the PDF; the .ai is refused").toHaveCount(2);
  await f.locator('[type="submit"]').click();
  await expect(panel.locator("#oppForm")).toHaveCount(0);
  const made = panel.locator(".odetail .dgx");
  await expect(made.locator(".dgx-h")).toContainText("تطبيق هاتف متكامل");
  await expect(panel.locator(".odetail .dgf.own"), "its file, once the request exists").toHaveCount(1, { timeout: 10_000 });
  const all = (await (await studio.request.get("/api/orders")).json()).orders;
  const m = all.find(o => o.name === name);
  expect(m).toMatchObject({ manual: true, package: "d-app", packageName: "تطبيق هاتف متكامل", link: "https://madar.example", deadline: "2027-02-15" });
  expect(m.digital.needs.length).toBe(1);
  expect(m.digital.langs).toEqual(["العربية", "الإنجليزية"]);
  expect(m.digital.budget).toBeTruthy();
  expect(m.digital.links).toEqual(["https://madar.example"]);
  expect(m.studioFiles.map(x => x.name)).toEqual(["brief.pdf"]);
  const mf = m.studioFiles[0].url;
  expect((await studio.request.get(mf)).status()).toBe(200);

  // the form again: the video side as it was
  await panel.click("[data-oppnew]");
  await panel.click('[data-oppmode="video"]');
  await expect(panel.locator("#oppForm [data-donly]").first()).toBeHidden();
  await expect(panel.locator('#oppForm input[name="title"]')).toBeVisible();
  await expect(panel.locator('#oppForm [type="submit"]')).toHaveText("إضافة الفرصة");
  // and a video opportunity is still added as before (no digital answers, no card)
  await panel.locator('#oppForm input[name="name"]').fill("E2E فيديو " + stamp);
  await panel.locator('#oppForm input[name="title"]').fill("فيديو إطلاق");
  await panel.locator('#oppForm [type="submit"]').click();
  const vrow = panel.locator(".orow", { hasText: "E2E فيديو " + stamp });
  await expect(vrow).toBeVisible();
  await expect(vrow.locator(".dgt")).toHaveCount(0);
  await expect(panel.locator(".odetail .dgx"), "a video request keeps its plain details").toHaveCount(0);

  // deleting a request deletes its files: the studio's own and the conversation's
  await panel.locator(".orow", { hasText: m.code }).click();
  await panel.locator(".odetail [data-odel]").click(); await panel.locator(".cfm-ov [data-cfok]").click();
  await expect(panel.locator(".orow", { hasText: m.code })).toHaveCount(0);
  expect((await studio.request.get(mf)).status()).toBe(404);
  const site = all.find(o => o.code === code);
  expect((await studio.request.delete("/api/orders?key=" + encodeURIComponent(site.key))).status()).toBe(200);
  expect((await studio.request.get(theirs.url)).status()).toBe(404);

  expect(errors, "no script errors").toEqual([]);
  await Promise.all([client.close(), studio.close()]);
});
