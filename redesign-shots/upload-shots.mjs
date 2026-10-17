// Upload, the sample gallery and Analyzing at 375px and 320px, plus the
// handed-over refusal notice, the sample details sheet and Analyzing reconnecting.
// Usage: PW=<file URL of playwright/index.mjs> node upload-shots.mjs <outDir>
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

const screen = (page) => page.locator(".phone-screen");

async function shot(page, name, heading) {
  await screen(page).evaluate((el, text) => {
    const h = [...el.querySelectorAll("h2")].find((x) => x.textContent === text);
    el.scrollTop = h ? h.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 16 : 0;
  }, heading);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("shot", name);
}

async function step(label, fn) {
  try {
    await fn();
  } catch (e) {
    console.log("FAILED", label, e.message.split("\n")[0]);
  }
}

for (const width of [375, 320]) {
  const page = await open(width);

  await step(`upload ${width}`, async () => {
    await page.goto(`${BASE}/upload`);
    await page.waitForLoadState("networkidle");
    await shot(page, `upload-${width}`);
    await shot(page, `gallery-${width}`, "Sample sheets");
  });

  await step(`notice ${width}`, async () => {
    await page.evaluate(() =>
      sessionStorage.setItem(
        "inform:notice",
        JSON.stringify("That read was interrupted and couldn't be picked back up. Nothing was read, so nothing was guessed. Pick a sheet to start again."),
      ),
    );
    await page.goto(`${BASE}/upload`);
    await page.waitForLoadState("networkidle");
    await shot(page, `upload-notice-${width}`);
  });

  if (width === 375) {
    await step("details", async () => {
      await page.locator('[aria-label^="Details:"]').first().click();
      await shot(page, `sample-details-${width}`);
      await page.keyboard.press("Escape");
    });
  }

  await step(`analyzing ${width}`, async () => {
    let phase = "pending";
    await page.route("**/reads/demo*", async (r) => {
      if (phase === "pending") await new Promise((res) => setTimeout(res, 1000));
      if (phase === "down") return r.fulfill({ status: 502, body: "Bad gateway" });
      return r.fulfill({
        json: { read_id: "demo", sample_id: null, live: true, status: "pending", progress: 0.42, message: "Reading the numbers", extraction: null },
      });
    });
    await page.evaluate(() => sessionStorage.setItem("inform:photo", JSON.stringify("/upload/inbody-270.png")));
    await page.goto(`${BASE}/upload/analyzing?read_id=demo&upload=1`);
    await page.waitForTimeout(2500);
    await shot(page, `analyzing-${width}`);
    if (width === 375) {
      phase = "down";
      await page.waitForTimeout(2500);
      await shot(page, `analyzing-reconnecting-${width}`);
    }
  });

  await page.close();
}

await browser.close();
