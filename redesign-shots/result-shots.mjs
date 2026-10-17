// Result at 375px and 320px: the clean sample walked to Result, then loading,
// a network error, the arm-flag sample, and a mocked "balance not checked" plan.
// Result scrolls inside .phone-screen, so "full" shots grow the viewport to fit it.
// Usage: PW=<file URL of playwright/index.mjs> node result-shots.mjs <outDir>
import { mkdirSync } from "node:fs";

const { chromium } = await import(process.env.PW ?? "playwright");
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const BASE = "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome" });

async function open(width) {
  const page = await browser.newPage({ viewport: { width, height: 812 }, deviceScaleFactor: 2 });
  await page.route("**/capabilities", (r) => r.fulfill({ json: { live_read_available: false } }));
  await page.route("**/auth/me", (r) => r.fulfill({ status: 401, json: { detail: "Not signed in" } }));
  return page;
}

async function pickSample(page, re) {
  await page.goto(`${BASE}/upload`);
  await page.waitForLoadState("networkidle");
  const cards = page.locator('[aria-label^="Use sample:"]');
  const names = await cards.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  const i = names.findIndex((n) => re.test(n));
  if (i < 0) throw new Error(`no sample matching ${re} in ${names.join(" | ")}`);
  await cards.nth(i).click();
  await page.waitForURL(/preview/, { timeout: 30000 });
  await page.waitForLoadState("networkidle");
}

async function toResult(page) {
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page.waitForURL(/profile|result/, { timeout: 15000 });
  if (page.url().includes("/profile")) {
    await page.getByLabel("Date of Birth").fill("1995-05-10");
    await page.getByText("Male", { exact: true }).click().catch(() => {});
    await page.getByLabel("Activity Level").selectOption({ index: 3 }).catch(() => {});
    await page.locator('input[name="goal"]').first().check({ force: true }).catch(() => {});
    await page.locator('button[type="submit"], button:has-text("Continue")').last().click();
    await page.waitForURL(/result/, { timeout: 15000 });
  }
  await settle(page);
}

async function settle(page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
}

const screen = (page) => page.locator(".phone-screen");

/** Viewport shot with the phone screen scrolled to the h2 reading `heading` (or the top). */
async function shot(page, name, heading) {
  await screen(page).evaluate((el, text) => {
    const h = [...el.querySelectorAll("h2")].find((x) => x.textContent === text);
    el.scrollTop = h ? h.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 16 : 0;
  }, heading);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("shot", name);
}

/** Whole screen: grow the viewport to the phone screen's scroll height. */
async function full(page, name) {
  const { width, height } = page.viewportSize();
  const h = await screen(page).evaluate((el) => el.scrollHeight);
  await page.setViewportSize({ width, height: h });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${name}.png` });
  await page.setViewportSize({ width, height });
  console.log("shot", name);
}

async function step(label, fn) {
  try {
    await fn();
  } catch (e) {
    console.log("FAILED", label, e.message.split("\n")[0]);
  }
}

const expandAll = (page) =>
  page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));

for (const width of [375, 320]) {
  const page = await open(width);
  await step(`${width} ready`, async () => {
    await pickSample(page, /\(clean\)/i);
    await toResult(page);
    await shot(page, `${width}-1-top`);
    await shot(page, `${width}-2-workout`, "Your workout");
    await full(page, `${width}-3-collapsed`);
    await expandAll(page);
    await full(page, `${width}-4-expanded`);
  });

  await step(`${width} balance not checked`, async () => {
    // The backend refuses the arm-flag sample's plan (see side-session notes), so the
    // "didn't check balance" branch is shown by mocking the plan's unconfirmed pairs.
    await page.route("**/plan", async (r) => {
      const res = await r.fetch();
      const json = await res.json();
      json.exercises.unconfirmed_imbalance_pairs = ["arm"];
      await r.fulfill({ response: res, json });
    });
    await page.goto(`${BASE}/result`);
    await settle(page);
    await shot(page, `${width}-5-balance-not-checked`, "Your workout");
    await page.unroute("**/plan");
  });

  if (width === 320) continue;

  await step("loading", async () => {
    await page.route("**/plan", () => {}); // never answers
    await page.goto(`${BASE}/result`);
    await page.waitForTimeout(1500);
    await shot(page, `${width}-6-loading`);
    await page.unroute("**/plan");
  });

  await step("network error", async () => {
    await page.route("**/plan", (r) => r.abort("failed"));
    await page.goto(`${BASE}/result`);
    await settle(page);
    await shot(page, `${width}-7-network-error`);
    await page.unroute("**/plan");
  });

  await step("arm-flag sample", async () => {
    await pickSample(page, /arm flag/i);
    const matches = page.getByRole("button", { name: / matches my sheet$/ });
    while ((await matches.count()) > 0) await matches.first().click();
    await toResult(page);
    await full(page, `${width}-8-arm-flag-sample`);
  });

  await step("guest save dialog", async () => {
    await pickSample(page, /\(clean\)/i);
    await toResult(page);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await shot(page, `${width}-9-guest-save`);
  });
}

await browser.close();
