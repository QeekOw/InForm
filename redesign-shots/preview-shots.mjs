// Merged Preview screen at 375px (and the flagged state at 320px): clean, flagged
// before and after fixing, a range error, demo values, refused sample, the photo
// and info dialogs, then the flagged sample walked through Profile to Result.
// Usage: PW=<file URL of playwright/index.mjs> node preview-shots.mjs <outDir>
import { mkdirSync } from "node:fs";

const { chromium } = await import(process.env.PW ?? "playwright");
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const BASE = "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome" });

async function open(width) {
  const page = await browser.newPage({ viewport: { width, height: 812 }, deviceScaleFactor: 2 });
  // No model locally: force the stored-read path. No database: answer as a guest.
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

async function shot(page, name, fullPage = true) {
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage });
  console.log("shot", name, page.url());
}

async function step(label, fn) {
  try {
    await fn();
  } catch (e) {
    console.log("FAILED", label, e.message.split("\n")[0]);
  }
}

const confirmState = async (page) => {
  const btn = page.getByRole("button", { name: "Confirm", exact: true });
  const disabled = await btn.isDisabled();
  const reason = disabled ? await page.locator("#confirm-blocked").textContent() : "";
  console.log("  Confirm", disabled ? `disabled: ${reason}` : "enabled");
  return btn;
};

const page = await open(375);

await step("clean", async () => {
  await pickSample(page, /\(clean\)/i);
  await confirmState(page);
  await shot(page, "3-preview-clean");
});

await step("range error", async () => {
  await page.getByRole("button", { name: "Edit Weight" }).click();
  await page.getByLabel("Weight", { exact: true }).fill("999");
  await confirmState(page);
  await shot(page, "3b-preview-range-error");
});

// The "Misread Lean Mass" real printout has six flagged values. The arm-flag sample is
// walked separately below: its stored read doesn't list the arms the backend flags.
await step("flagged", async () => {
  await pickSample(page, /misread lean mass/i);
  await confirmState(page);
  await shot(page, "6-preview-flagged");
});

await step("photo and info dialogs", async () => {
  await page.getByRole("button", { name: "View the full sheet photo" }).click();
  await shot(page, "6a-preview-photo", false);
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: /What the marks mean/ }).click();
  await shot(page, "6b-preview-info", false);
  await page.getByRole("button", { name: "Got it" }).click();
});

await step("fix flagged", async () => {
  // Lean Body Mass was misread as 7 kg (out of range, so "It matches" isn't offered):
  // type the value the sheet's Weight and Percent Body Fat imply, then confirm the rest as read.
  const w = Number(await page.getByLabel("Weight", { exact: true }).inputValue());
  const pbf = Number(await page.getByLabel("Percent Body Fat", { exact: true }).inputValue());
  const lbm = page.getByLabel("Lean Body Mass", { exact: true });
  await lbm.fill(String(Math.round(w * (1 - pbf / 100) * 10) / 10));
  await lbm.blur();
  // The arms dropped their second decimal (the photo shows 3.59 and 3.53). The stored
  // read doesn't flag them but the backend's arm-precision check does, so fix them in place.
  for (const [label, v] of [["Left Arm", "3.59"], ["Right Arm", "3.53"]]) {
    await page.getByRole("button", { name: `Edit ${label}` }).click();
    await page.getByLabel(label, { exact: true }).fill(v);
  }
  await confirmState(page);
  const matches = page.getByRole("button", { name: / matches my sheet$/ });
  while ((await matches.count()) > 0) await matches.first().click();
  await confirmState(page);
  await shot(page, "6c-preview-flagged-fixed");
});

await step("confirm to profile", async () => {
  await (await confirmState(page)).click();
  await page.waitForURL(/profile|result/, { timeout: 15000 });
  await shot(page, "6d-profile");
});

await step("profile to result", async () => {
  if (!page.url().includes("/profile")) return;
  await page.getByLabel("Date of Birth").fill("1995-05-10");
  await page.getByText("Male", { exact: true }).click().catch(() => {});
  await page.getByLabel("Activity Level").selectOption({ index: 3 }).catch(() => {});
  await page.locator('input[name="goal"]').first().check({ force: true }).catch(() => {});
  await page.locator('button[type="submit"], button:has-text("Continue")').last().click();
  await page.waitForURL(/result/, { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2000);
  await shot(page, "6e-result");
});

await step("arm-flag sample to result", async () => {
  await pickSample(page, /arm flag/i);
  const matches = page.getByRole("button", { name: / matches my sheet$/ });
  while ((await matches.count()) > 0) await matches.first().click();
  await (await confirmState(page)).click();
  await page.waitForURL(/result/, { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2000);
  await shot(page, "6f-result-arm-flag-refused");
});

await step("refused sample", async () => {
  await pickSample(page, /refusal/i);
  await shot(page, "9-preview-refused");
});

await step("demo values", async () => {
  await page.evaluate(() => sessionStorage.clear());
  await page.goto(`${BASE}/preview`);
  await page.waitForLoadState("networkidle");
  await confirmState(page);
  await shot(page, "10-preview-demo");
});

await step("old edit link", async () => {
  await page.goto(`${BASE}/preview/edit`);
  await page.waitForURL(/\/preview$/, { timeout: 10000 });
  console.log("  /preview/edit ->", page.url());
});

const narrow = await open(320);
await step("flagged 320", async () => {
  await pickSample(narrow, /misread lean mass/i);
  await shot(narrow, "6-preview-flagged-320");
});

await browser.close();
