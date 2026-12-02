// The Eyeblink Digital wing (2 Dec): /digital in both languages, every word from the panel's content (digital.wing, built into the
// page until the panel publishes it); the five layers closed at first, then open with the third one lit when its words are read
// (a computer: the middle of the screen) or swiped to (a phone: the row under the stack); no sideways scroll; and on the services
// page the fifth card, the last of the row, opens the wing.
import { test, expect } from "@playwright/test";

test("the wing and its card on the services page", async ({ browser }) => {
  for (const [base, h1] of [["/", "حضور رقمي يليق بما تبنيه"], ["/en/", "A digital presence worthy of what you build"]]) {
    for (const vp of [{ width: 1366, height: 860 }, { width: 390, height: 844 }]) {
      const ctx = await browser.newContext({ viewport: vp }), page = await ctx.newPage(), errs = [];
      await ctx.addInitScript(() => { try { sessionStorage.setItem("eb-intro", "1"); } catch (_) {} });
      page.on("pageerror", e => errs.push(e.message));
      await page.goto(base + "digital");
      await expect(page.locator(".dw-copy h1")).toHaveText(h1);
      expect(await page.evaluate(() => [...document.querySelectorAll('[data-t^="digital"]')].filter(e => !e.textContent.trim()).map(e => e.dataset.t))).toEqual([]);
      expect(await page.evaluate(() => [".dw-sl", ".dw-ly", ".dw-type", ".dw-stages li", ".dw-promises>div"].map(s => document.querySelectorAll(s).length).join(","))).toBe("5,5,4,9,3");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll").toBe(true);
      const stage = page.locator(".dw-stage");
      await expect(stage).not.toHaveClass(/open/);
      if (vp.width > 760) await page.evaluate(() => document.querySelectorAll(".dw-ly")[2].scrollIntoView({ block: "center" }));
      else await page.evaluate(() => { const s = document.querySelector(".dw-stage"); scrollTo(0, s.getBoundingClientRect().top + scrollY - 64);
        const row = document.querySelector(".dw-flow"), li = document.querySelectorAll(".dw-ly")[2], a = li.getBoundingClientRect(), b = row.getBoundingClientRect();
        row.scrollBy({ left: a.left + a.width / 2 - (b.left + b.width / 2), behavior: "instant" }); });
      await expect(stage).toHaveClass(/open/); await expect(stage).toHaveAttribute("data-on", "2");
      expect(errs, "no page errors").toEqual([]); await ctx.close();
    }
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } }), page = await ctx.newPage();
    await ctx.addInitScript(() => { try { sessionStorage.setItem("eb-intro", "1"); } catch (_) {} });
    await page.goto(base + "services");
    const card = page.locator(".grid3 .dwcard");
    await expect(card).toHaveCount(1);
    expect(await card.evaluate(a => a.parentElement.lastElementChild === a)).toBe(true);
    await card.click(); await page.waitForURL(/\/digital$/); await expect(page.locator(".dw-copy h1")).toHaveText(h1);
    await ctx.close();
  }
});
