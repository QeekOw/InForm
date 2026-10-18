// Step 5 of docs/visual-redesign.md: Preview clean and with four flagged values,
// at 375 and 320px, plus the height of each flagged row and of the whole page.
// Usage: PW=<file URL of playwright/index.mjs> node preview-visual-shots.mjs <outDir>
import { mkdirSync } from "node:fs";

const { chromium } = await import(process.env.PW ?? "playwright");
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const BASE = "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome" });

for (const width of [375, 320]) {
  const page = await browser.newPage({ viewport: { width, height: 812 }, deviceScaleFactor: 2 });
  await page.route("**/capabilities", (r) => r.fulfill({ json: { live_read_available: false } }));
  await page.route("**/auth/me", (r) => r.fulfill({ status: 401, json: { detail: "Not signed in" } }));
  for (const [name, re] of [["clean", /\(clean\)/i], ["flagged", /misread lean mass/i]]) {
    await page.goto(`${BASE}/upload`);
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(`${BASE}/upload`);
    await page.waitForLoadState("networkidle");
    const cards = page.locator('[aria-label^="Use sample:"]');
    const names = await cards.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
    await cards.nth(names.findIndex((n) => re.test(n))).click();
    await page.waitForURL(/preview/, { timeout: 30000 });
    await page.waitForLoadState("networkidle");
    await page.mouse.move(0, 0);
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => ({
      // Preview scrolls inside .phone-screen; "screens" is its height over one 812px screen.
      screens: +(document.querySelector(".phone-screen").scrollHeight / 812).toFixed(2),
      rows: [...document.querySelectorAll("dl > div")]
        .filter((d) => /bg-(flag|danger)-soft/.test(d.className))
        .map((d) => `${d.querySelector("dt")?.textContent}: ${Math.round(d.getBoundingClientRect().height)}px`),
      overflowX: document.documentElement.scrollWidth > innerWidth,
    }));
    console.log(width, name, JSON.stringify(m));
    const h = await page.locator(".phone-screen").evaluate((el) => el.scrollHeight);
    await page.setViewportSize({ width, height: h });
    await page.screenshot({ path: `${out}/${width}-${name}.png` });
    await page.setViewportSize({ width, height: 812 });
  }
  await page.close();
}
await browser.close();
