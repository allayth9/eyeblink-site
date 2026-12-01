// The app on the home page (1 Dec, Laith chose «A, the perfume»): the section sits between the numbers and the contact card in both
// languages; its badges answer per device: a computer gets a QR code by the badge (Escape closes it), an iPhone gets the guide as a bottom
// sheet (the back button closes it and stays on the page). The phone itself is WebGL from a CDN: not asserted here.
import { test, expect, devices } from "@playwright/test";

test("the app section and its badges", async ({ browser }) => {
  for (const [path, title] of [["/", "افتحه على هاتفك"], ["/en/", "Open it on your phone"]]) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } }), page = await ctx.newPage(), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    await page.goto(path); await expect(page.locator("#app .appad-badges")).toBeVisible();
    expect(await page.evaluate(() => [...document.querySelectorAll("main [data-sec]")].filter(s => !s.hidden).map(s => s.dataset.sec).join())).toMatch(/stats,app,cta/);
    await page.locator('#app [data-install="ios"]').click();
    const sheet = page.locator("body > .inst.show"); await expect(sheet).toBeVisible(); await expect(sheet.locator(".inst-h b")).toHaveText(title);
    await expect(sheet.locator(".inst-qr canvas")).toHaveCount(1);
    await page.keyboard.press("Escape"); await expect(page.locator(".inst")).toHaveCount(0);
    expect(errs, "no page errors").toEqual([]); await ctx.close();
  }
  // an iPhone: Apple lets no page install itself, so the guide; a bottom sheet, and the back button closes it and stays on the page
  const ctx = await browser.newContext({ ...devices["iPhone 13"] }), page = await ctx.newPage();
  await page.goto("/"); const b = page.locator('#app [data-install="ios"]'); await b.scrollIntoViewIfNeeded(); await b.tap();
  await expect(page.locator("body > .inst.ph.show .inst-st li")).toHaveCount(3);
  await expect.poll(() => page.evaluate(() => !!(history.state && history.state.ebov)), { message: "back.js took its step" }).toBe(true);
  const here = page.url(); await page.evaluate(() => history.back());
  await expect(page.locator(".inst")).toHaveCount(0); expect(page.url()).toBe(here);
  await ctx.close();
});
