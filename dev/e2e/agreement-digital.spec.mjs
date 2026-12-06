// Eyeblink Digital agreements (7 Dec): a request for a store opens a store agreement (its kind picked from the package, its own
// clauses and lists, the site's currency, not the «عند» of «عند التواصل»); the payment schedule is Laith's: he writes the first
// payment and the stages after it share the rest, «+ دفعة» adds a stage, a schedule that does not add up to 100% is not issued; the
// clauses follow the numbers until one is rewritten by hand, and then a change of kind asks once; the client's page shows the
// agreement's title, its schedule and its four facts. A video request still opens the video agreement. On the local copy.
import { test, expect } from "@playwright/test";
import { ADMIN_PASSWORD } from "../playwright.config.mjs";

const stamp = Date.now();

test("a digital agreement: the kind from the package, Laith's payment schedule, the clauses that follow, the client's page", async ({ browser }) => {
  const client = await browser.newContext(), studio = await browser.newContext();
  const panel = await studio.newPage(), errors = [];
  panel.on("pageerror", e => errors.push(e.message));
  await panel.goto("/admin/orders");
  await panel.locator('input[type="password"]:visible').fill(ADMIN_PASSWORD);
  await panel.keyboard.press("Enter");
  await expect(panel.locator('[data-ofilter="all"]')).toBeVisible({ timeout: 15_000 });
  // the two requests come in by hand («فرصة جديدة»), so the site's request limit stays for the tests of the site's own windows
  const manual = data => studio.request.post("/api/orders", { data: { action: "manual", name: "لمسة للعطور", email: `ag.${stamp}@example.test`, source: "other", ...data } }).then(r => r.json());
  const code = (await manual({ package: "d-store", packageName: "متجر إلكتروني", value: "عند التواصل", details: "E2E: متجر عطور", digital: { idea: "E2E: متجر عطور" } })).code;
  const vcode = (await manual({ package: "reel", packageName: "ريل", value: "$150", details: "E2E: ريل" })).code;
  expect(code && vcode).toBeTruthy();
  await panel.reload();
  await panel.locator(".orow", { hasText: code }).click({ timeout: 15_000 });
  await panel.locator('.odetail [data-dnew][data-type="agreement"]').click();
  const sheet = panel.locator("#dsheet");
  await expect(sheet.locator(".dtop b")).toHaveText("اتفاقية · Eyeblink Digital");
  await expect(sheet.locator('.dkseg [aria-pressed="true"]'), "the kind from the package").toHaveText("متجر");
  await expect(sheet.locator(".dkn")).toContainText("اختير من باقة الطلب «متجر إلكتروني»");
  expect(await sheet.locator("[data-dcur]").inputValue(), "the site's currency, not «عند»").toBe("$");
  const heads = await sheet.locator('[data-dp^="clauses."][data-dp$=".h"]').evaluateAll(els => els.map(e => e.value));
  expect(heads).toContain("الدفع الإلكتروني");
  expect(heads).not.toContain("الملفات المفتوحة");
  await expect(sheet.locator('[data-dp="includes"]')).toHaveValue(/السلة وإتمام الطلب/);
  // the stages clause names the life cycle and the stages as the standards do, and what the store adds in its place
  await expect(sheet.locator('textarea[data-dp^="clauses."]').filter({ hasText: "دورة حياة تطوير البرمجيات الآمنة (SSDLC)" })).toHaveValue(/ثم معمارية النظام ونمذجة التهديدات، ثم التطوير البرمجي بدورات قصيرة \(Sprints\) ويشمل كتالوج المنتجات.*اختبار عمليات الدفع في البيئة التجريبية لبوابة الدفع \(Sandbox\)، ثم اختبار قبول المستخدم \(UAT\)/);
  expect(heads).toContain("اختبار قبول المستخدم (UAT)");

  await sheet.locator('[data-dp="title"]').fill("متجر لمسة");
  await sheet.locator('[data-dp="items.0.unit"]').fill("6000");
  const pct = i => sheet.locator(`[data-dsch="${i}"]`), amt = sheet.locator(".dsch .dsamt"), sum = sheet.locator(".dssum");
  const valueClause = sheet.locator('textarea[data-dp^="clauses."]').filter({ hasText: "قيمة المشروع الإجمالية" });
  await expect(pct(0)).toHaveValue("50");
  // Laith's first payment: the stages after it share the rest, in whole numbers, and the value clause follows
  await pct(0).fill("35");
  await expect(pct(1)).toHaveValue("33"); await expect(pct(2)).toHaveValue("32");
  await expect(amt).toHaveText(["$2100", "$1980", "$1920"]);
  await expect(sum).toHaveText("المجموع 100%");
  await expect(valueClause).toHaveValue(/قيمة المشروع الإجمالية \$6000، تُدفع على مراحل: 35% عند توقيع الاتفاقية، و33% عند اعتماد تصاميم واجهة المستخدم \(UI\)، و32% قبل الإطلاق/);
  // a longer project: a fourth stage; the first payment stays and the rest is shared again
  await sheet.locator("[data-dschadd]").click();
  await expect(sheet.locator(".dsch .dirow")).toHaveCount(4);
  await expect(pct(0)).toHaveValue("35"); await expect(pct(1)).toHaveValue("22"); await expect(pct(2)).toHaveValue("22"); await expect(pct(3)).toHaveValue("21");
  await expect(sheet.locator('[data-dp="schedule.2.h"]')).toHaveValue("عند اكتمال التطوير البرمجي");
  // the last stage has nothing after it: a wrong total shows, and the agreement is not issued
  await pct(3).fill("40");
  await expect(sum).toHaveClass(/bad/);
  await sheet.locator("[data-dissue]").click();
  await expect(panel.locator("#toast")).toHaveText("مجموع جدول الدفعات يجب أن يكون 100%");
  await pct(1).fill("30");
  await expect(sum).toHaveText("المجموع 100%");
  expect([await pct(2).inputValue(), await pct(3).inputValue()]).toEqual(["18", "17"]);

  // the kind: untouched clauses are written again for an app (the schedule stays); a clause rewritten by hand asks once
  await sheet.locator('[data-dkind="app"]').click();
  await expect(sheet.locator('.dkseg [aria-pressed="true"]')).toHaveText("تطبيق");
  expect(await sheet.locator('[data-dp^="clauses."][data-dp$=".h"]').evaluateAll(els => els.map(e => e.value))).toContain("النشر في متاجر التطبيقات");
  await expect(sheet.locator(".dsch .dirow")).toHaveCount(4);
  await sheet.locator('[data-dp="clauses.0.p"]').fill("نص كتبته بيدي");
  await sheet.locator('[data-dkind="store"]').click();
  await expect(sheet.locator(".dkn")).toHaveClass(/warn/);
  await expect(sheet.locator('.dkseg [aria-pressed="true"]')).toHaveText("تطبيق");
  await sheet.locator('[data-dkind="store"]').click();
  await expect(sheet.locator('.dkseg [aria-pressed="true"]')).toHaveText("متجر");
  await expect(sheet.locator('[data-dp="clauses.0.p"]')).not.toHaveValue("نص كتبته بيدي");

  // issued: the client's page
  await sheet.locator("[data-dissue]").click();
  await expect(sheet.locator(".dok")).toContainText("جاهز");
  const url = await sheet.locator(".dlink").textContent();
  await expect(sheet.locator("#dmsg")).toHaveValue(/اتفاقية التصميم والتطوير/);
  const page = await client.newPage();
  await page.goto(new URL(url).pathname);
  await expect(page.locator(".kind b")).toHaveText("اتفاقية تصميم وتطوير");
  await expect(page.locator(".party").first()).toContainText("Eyeblink Digital · المواقع والتطبيقات والمنصات");
  const rows = page.locator(".block", { hasText: "جدول الدفعات" }).locator("tbody tr");
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toContainText("35%"); await expect(rows.first()).toContainText("$2,100");
  await expect(page.locator(".facts.f4 > div")).toHaveCount(4);
  await expect(page.locator(".facts.f4")).toContainText("على 4 مراحل");
  await expect(page.locator(".facts.f4")).toContainText("60 يوماً");
  await expect(page.locator(".clauses")).toContainText("الدفع الإلكتروني");

  // a video request: the video agreement, as before
  await sheet.locator("[data-dclose]").first().click();
  await panel.locator(".orow", { hasText: vcode }).click();
  await panel.locator('.odetail [data-dnew][data-type="agreement"]').click();
  await expect(sheet.locator(".dtop b")).toHaveText("اتفاقية");
  await expect(sheet.locator('.dkseg [aria-pressed="true"]')).toHaveText("الإنتاج المرئي");
  await expect(sheet.locator('[data-dp="plan"]')).toBeVisible();
  await expect(sheet.locator(".dsch")).toHaveCount(0);
  expect(await sheet.locator('[data-dp^="clauses."][data-dp$=".h"]').evaluateAll(els => els.map(e => e.value))).toContain("الملفات المفتوحة");
  expect(errors).toEqual([]);
});
