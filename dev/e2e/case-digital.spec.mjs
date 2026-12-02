// The first case study of Eyeblink Digital (2 Dec): /work/eyeblink-platform in both languages, every word from the panel's content
// (digital.case, built into the page until the panel publishes it) in the structure A–H, and every picture loaded; on the works page its card comes first,
// «المواقع والتطبيقات» joins the filters, and the card opens the case study (after the site's blink).
import { test, expect } from "@playwright/test";

test("the case study and its card on the works page", async ({ browser }) => {
  test.setTimeout(90000);   // four visits that wait for every real screen to load (the gallery), then the works page twice
  for (const [base, h1, filter] of [["/", "منصة Eyeblink", "المواقع والتطبيقات"], ["/en/", "The Eyeblink Platform", "Web & apps"]]) {
    for (const vp of [{ width: 1366, height: 860 }, { width: 390, height: 844 }]) {
      const ctx = await browser.newContext({ viewport: vp }), page = await ctx.newPage(), errs = [];
      await ctx.addInitScript(() => { try { sessionStorage.setItem("eb-intro", "1"); } catch (_) {} });
      page.on("pageerror", e => errs.push(e.message));
      await page.goto(base + "work/eyeblink-platform");
      await expect(page.locator("main.dc .dc-hero h1")).toHaveText(h1);
      // every bound word has its text, and the opening scene is the one for this width and language
      expect(await page.evaluate(() => [...document.querySelectorAll('[data-t^="digital"]')].filter(e => !e.textContent.trim()).map(e => e.dataset.t))).toEqual([]);
      // the structure of Laith's guidelines (2 Dec): 7 overview lines, 5 approach steps, 4 systems, 6 technology parts, 7 real screens, 4 numbers
      expect(await page.evaluate(() => [".dc-facts dl>div", ".dc-steps li", ".dc-mod", ".dc-tech li", ".dc-shot", ".dc-nums dl>div"].map(s => document.querySelectorAll(s).length).join(","))).toBe("7,5,4,6,7,4");
      const scene = await page.evaluate(() => document.querySelector(".dc-stage img").currentSrc);
      expect(scene).toMatch(new RegExp("case-" + (vp.width < 761 ? "ph" : "pc") + "-" + (base === "/" ? "ar" : "en") + "\\.jpg"));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll").toBe(true);
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } });
      await expect.poll(() => page.evaluate(() => [...document.querySelectorAll("main.dc img")].every(i => i.complete && i.naturalWidth > 0)), { message: "every picture loaded" }).toBe(true);
      expect(errs, "no page errors").toEqual([]); await ctx.close();
    }
    // the works page: the case study's card first, its filter, and it opens the case study
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } }), page = await ctx.newPage();
    await ctx.addInitScript(() => { try { sessionStorage.setItem("eb-intro", "1"); } catch (_) {} });
    await page.goto(base + "work");
    const card = page.locator("#workGrid > .pw").first();
    await expect(card).toHaveClass(/dcard/); await expect(card.locator("h3")).toHaveText(h1);
    if (await page.locator("#filters").isVisible()) await expect(page.locator("#filters button").last()).toHaveText(filter);
    await card.locator("a.proj").click();
    await page.waitForURL(/\/work\/eyeblink-platform$/); await expect(page.locator("main.dc h1")).toHaveText(h1);
    await ctx.close();
  }
});
