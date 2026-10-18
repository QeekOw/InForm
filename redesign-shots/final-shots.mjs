// Final "after" set at 375px and 320px: the guest path (Home, Upload, Preview,
// Profile, Result) with the clean sample, then Dashboard, History, a history
// entry and Account with auth and scans mocked (there is no database locally).
// The mocked scans reuse the real /plan response from the guest walk.
// Usage: PW=<file URL of playwright/index.mjs> node final-shots.mjs <outDir>
import { mkdirSync } from "node:fs";

const { chromium } = await import(process.env.PW ?? "playwright");
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const BASE = "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome" });

const screen = (page) => page.locator(".phone-screen");

async function settle(page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1200);
}

/** The Next.js dev badge isn't part of the app. */
const hideDevBadge = (page) => page.evaluate(() => document.querySelectorAll("nextjs-portal").forEach((n) => n.remove()));

async function shot(page, name) {
  await hideDevBadge(page);
  await screen(page).evaluate((el) => (el.scrollTop = 0)).catch(() => {});
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("shot", name);
}

/** Whole screen: grow the viewport to the phone screen's scroll height. */
async function full(page, name) {
  const { width, height } = page.viewportSize();
  const h = await screen(page).evaluate((el) => el.scrollHeight);
  await page.setViewportSize({ width, height: Math.max(h, height) });
  await page.waitForTimeout(400);
  await hideDevBadge(page);
  await page.screenshot({ path: `${out}/${name}.png` });
  await page.setViewportSize({ width, height });
  console.log("shot", name);
}

/** Text under 12px that isn't an 11px label, and controls under 44px tall or wide. */
async function audit(page, name) {
  const found = await page.evaluate(() => {
    const issues = [];
    for (const el of document.querySelectorAll(".phone-screen *")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (own && size < 11) issues.push(`${size}px text: ${el.textContent.trim().slice(0, 40)}`);
      if (el.matches("a, button, input, select, textarea, [role=button]") && !el.closest("dl") && (r.height < 44 || r.width < 44) && el.type !== "radio" && el.type !== "checkbox")
        issues.push(`${Math.round(r.width)}x${Math.round(r.height)} ${el.tagName.toLowerCase()}: ${(el.getAttribute("aria-label") || el.textContent).trim().slice(0, 40)}`);
    }
    return issues;
  });
  for (const i of found) console.log("  audit", name, i);
}

async function step(label, fn) {
  try {
    await fn();
  } catch (e) {
    console.log("FAILED", label, e.message.split("\n")[0]);
  }
}

let planJson = null;
let planUser = null;

async function guest(width) {
  const page = await browser.newPage({ viewport: { width, height: 812 }, deviceScaleFactor: 2 });
  await page.route("**/capabilities", (r) => r.fulfill({ json: { live_read_available: false } }));
  await page.route("**/auth/me", (r) => r.fulfill({ status: 401, json: { detail: "Not signed in" } }));
  page.on("response", async (res) => {
    if (res.url().endsWith("/plan") && res.ok()) {
      planJson = await res.json().catch(() => planJson);
      planUser = res.request().postDataJSON()?.user ?? planUser;
    }
  });
  await step(`${width} guest`, async () => {
    await page.goto(BASE);
    await settle(page);
    await shot(page, `${width}-1-home`);
    await audit(page, `${width} home`);

    await page.goto(`${BASE}/upload`);
    await settle(page);
    await shot(page, `${width}-2-upload`);
    await audit(page, `${width} upload`);

    const cards = page.locator('[aria-label^="Use sample:"]');
    const names = await cards.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
    const i = names.findIndex((n) => /\(clean\)/i.test(n));
    if (i < 0) throw new Error(`no clean sample in ${names.join(" | ")}`);
    await cards.nth(i).click();
    await page.waitForURL(/preview/, { timeout: 30000 });
    await settle(page);
    await shot(page, `${width}-3-preview`);
    await full(page, `${width}-3-preview-full`);
    await audit(page, `${width} preview`);

    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await page.waitForURL(/profile/, { timeout: 15000 });
    await settle(page);
    await shot(page, `${width}-4-profile`);
    await audit(page, `${width} profile`);
    await page.getByLabel("Date of Birth").fill("1995-05-10");
    await page.getByText("Male", { exact: true }).click().catch(() => {});
    await page.getByLabel("Activity Level").selectOption({ index: 3 }).catch(() => {});
    await page.locator('input[name="goal"]').first().check({ force: true }).catch(() => {});
    await full(page, `${width}-4-profile-full`);
    await page.locator('button[type="submit"], button:has-text("Continue")').last().click();
    await page.waitForURL(/result/, { timeout: 15000 });
    await settle(page);
    await shot(page, `${width}-5-result`);
    await full(page, `${width}-5-result-full`);
    await audit(page, `${width} result`);
  });
  await page.close();
}

function mocks() {
  const now = Date.now();
  const day = 86400000;
  const account = {
    id: "acc-1",
    email: "rina.trial@example.com",
    created_at: new Date(now - 90 * day).toISOString(),
    name: "Rina",
    date_of_birth: planUser?.date_of_birth ?? "1995-05-10",
    height_cm: 168,
    default_biological_sex: planUser?.biological_sex ?? "male",
    default_activity_multiplier: planUser?.activity_multiplier ?? 1.55,
    default_fitness_goal: planUser?.fitness_goal ?? "fat_loss",
  };
  const m = planJson.measured ?? {};
  const base = {
    weight_kg: m.weight_kg ?? 72.4,
    percent_body_fat: m.percent_body_fat ?? 22.1,
    lean_body_mass_kg: m.lean_body_mass_kg ?? 56.4,
    skeletal_muscle_mass_kg: m.skeletal_muscle_mass_kg ?? 31.6,
  };
  // Four scans a month apart, newest first, drifting the way a cut would.
  const scans = [0, 1, 2, 3].map((k) => ({
    id: `scan-${k}`,
    created_at: new Date(now - (k * 30 + 2) * day).toISOString(),
    target_calories_kcal: planJson.nutrition.target_calories_kcal + k * 40,
    weight_kg: base.weight_kg + k * 0.9,
    percent_body_fat: base.percent_body_fat + k * 0.7,
    lean_body_mass_kg: base.lean_body_mass_kg - k * 0.1,
    skeletal_muscle_mass_kg: base.skeletal_muscle_mass_kg - k * 0.1,
    bmr_kcal: planJson.nutrition.bmr_kcal,
    has_corrections: k === 1,
    sample_id: null,
  }));
  const detail = {
    ...planJson,
    id: "scan-0",
    created_at: scans[0].created_at,
    source_device: "InBody 270",
    sample_id: null,
    profile: planUser,
    measured: m,
    effective_inbody: m,
    corrected_fields: planJson.corrected_fields ?? [],
    confirmed_fields: planJson.confirmed_fields ?? [],
  };
  return { account, scans, detail };
}

async function signedIn(width, { account, scans, detail }) {
  const page = await browser.newPage({ viewport: { width, height: 812 }, deviceScaleFactor: 2 });
  await page.route("**/capabilities", (r) => r.fulfill({ json: { live_read_available: false } }));
  await page.route("**/auth/me", (r) => r.fulfill({ json: account }));
  await page.route("**/scans", (r) => r.fulfill({ json: scans }));
  await page.route("**/scans/current", (r) => r.fulfill({ json: { ...detail, age_days: 64, is_stale: true } }));
  await page.route("**/scans/scan-*", (r) => r.fulfill({ json: detail }));
  await step(`${width} signed in`, async () => {
    for (const [name, path] of [
      ["6-dashboard", "/dashboard"],
      ["7-history", "/history"],
      ["8-history-entry", "/history/scan-0"],
      ["9-account", "/account"],
    ]) {
      await page.goto(`${BASE}${path}`);
      await settle(page);
      await shot(page, `${width}-${name}`);
      await full(page, `${width}-${name}-full`);
      await audit(page, `${width} ${name}`);
    }
    await page.getByRole("button", { name: /Edit Profile/ }).click();
    await page.waitForTimeout(400);
    await page.getByLabel("New Password", { exact: true }).fill("longenough1");
    await page.waitForTimeout(300);
    await full(page, `${width}-9-account-edit-full`);
    await audit(page, `${width} account edit`);
  });
  await page.close();
}

for (const width of [375, 320]) await guest(width);
if (!planJson) throw new Error("no /plan response captured");
const data = mocks();
for (const width of [375, 320]) await signedIn(width, data);
await browser.close();
