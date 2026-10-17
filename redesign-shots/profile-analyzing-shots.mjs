// Profile and Analyzing at 375px and 320px, plus the Profile age error and the
// Analyzing reconnect state. Analyzing polls a mocked read job: in progress,
// then complete, which should land on /preview.
// Usage: PW=<file URL of playwright/index.mjs> node profile-analyzing-shots.mjs <outDir>
import { mkdirSync } from "node:fs";

const { chromium } = await import(process.env.PW ?? "playwright");
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const BASE = "http://localhost:3000";
const API = "http://localhost:8001";
const browser = await chromium.launch({ channel: "chrome" });

async function open(width) {
  const page = await browser.newPage({ viewport: { width, height: 812 }, deviceScaleFactor: 2 });
  await page.route("**/capabilities", (r) => r.fulfill({ json: { live_read_available: false } }));
  await page.route("**/auth/me", (r) => r.fulfill({ status: 401, json: { detail: "Not signed in" } }));
  return page;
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

// The real stored read of the first sample, so "complete" carries a believable extraction.
const samples = await (await fetch(`${API}/samples`)).json();
const extraction = await (await fetch(`${API}/samples/${samples[0].id}`)).json();

for (const width of [375, 320]) {
  const page = await open(width);

  await step(`profile ${width}`, async () => {
    await page.goto(`${BASE}/profile`);
    await page.waitForLoadState("networkidle");
    // Widest activity label, to check it isn't cut off.
    await page.getByLabel("Activity Level").selectOption({ label: "Very active (6–7x a week)" });
    await shot(page, `profile-${width}`);
    if (width === 375) {
      await page.getByLabel("Date of Birth").fill("2020-01-01");
      await page.getByRole("button", { name: "Continue" }).click();
      await shot(page, `profile-age-error-${width}`);
    }
  });

  await step(`analyzing ${width}`, async () => {
    let polls = 0;
    let phase = "pending";
    await page.route("**/reads/demo*", async (r) => {
      polls++;
      // Hold each pending poll like the server's long poll does.
      if (phase === "pending") await new Promise((res) => setTimeout(res, 1000));
      if (phase === "down") return r.fulfill({ status: 502, body: "Bad gateway" });
      const done = phase === "complete";
      return r.fulfill({
        json: {
          read_id: "demo",
          sample_id: null,
          live: true,
          status: done ? "complete" : "pending",
          progress: done ? 1 : 0.42,
          message: done ? "Done" : "Reading the numbers",
          extraction: done ? extraction : null,
        },
      });
    });
    await page.goto(`${BASE}/upload`);
    await page.evaluate(() => sessionStorage.setItem("inform:photo", JSON.stringify("/upload/inbody-270.png")));
    await page.goto(`${BASE}/upload/analyzing?read_id=demo&upload=1`);
    await page.waitForTimeout(2500);
    await shot(page, `analyzing-${width}`, false);
    if (width === 375) {
      phase = "down";
      await page.waitForTimeout(2500);
      await shot(page, `analyzing-reconnecting-${width}`, false);
    }
    phase = "complete";
    await page.waitForURL(/\/preview/, { timeout: 15000 });
    console.log(`  analyzing -> ${page.url()} after ${polls} polls`);
  });

  await page.close();
}

await browser.close();
