const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { chromium } = require("../.local/qa/node_modules/playwright-core");
const { PDFDocument } = require("pdf-lib");

(async () => {
  const base = process.env.PUBLIC_BASE_URL;
  assert.equal(base, "http://localhost:1707");
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const site = await (await fetch(base + "/api/site")).json();
    const file = site.resume[0].file;
    const original = Buffer.from(
      await (await fetch(new URL(file, base))).arrayBuffer(),
    );
    const originalPages = (await PDFDocument.load(original)).getPageCount();
    const cta = page.getByRole("button", {
        name: "Download Resume",
        exact: true,
      }),
      dialog = page.getByRole("dialog", { name: "Resume preview" });
    let downloads = 0;
    page.on("download", () => downloads++);
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base);
      await cta.click();
      await dialog.locator("canvas").first().waitFor();
      assert.equal(await dialog.locator(".resumeSheet").count(), originalPages);
      assert.equal(downloads, 0);
      assert(
        await dialog.evaluate(
          (d) =>
            d.getBoundingClientRect().width <= innerWidth &&
            d.scrollWidth <= d.clientWidth + 1,
        ),
      );
      const sheet = dialog.locator(".resumeSheet").first();
      const before = (await sheet.boundingBox()).width;
      await dialog
        .getByRole("button", { name: "Zoom in", exact: true })
        .click();
      await page.waitForFunction(
        (n) => document.querySelector(".resumeSheet").offsetWidth > n,
        before,
      );
      await dialog
        .getByRole("button", { name: "Zoom out", exact: true })
        .click();
      await dialog
        .getByRole("button", { name: "Full screen", exact: true })
        .click();
      await dialog.getByRole("button", { name: "Exit full screen" }).waitFor();
      await dialog.getByRole("button", { name: "Exit full screen" }).click();
      await dialog
        .getByRole("button", { name: "Full screen", exact: true })
        .waitFor();
      await dialog.locator(".resumeSheet").last().scrollIntoViewIfNeeded();
      await dialog.locator(".resumeSheet").last().locator("canvas").waitFor();
      const done = page.waitForEvent("download");
      await dialog.getByRole("link", { name: "Download PDF" }).click();
      assert.deepEqual(await fs.readFile(await (await done).path()), original);
      downloads = 0;
      await dialog.locator(".resumeScroll").evaluate((e) => e.scrollTo(0, 0));
      await dialog.locator("canvas").first().waitFor();
      await page.screenshot({
        path: "validation/resume-preview-" + width + ".png",
      });
      if (width === 390) await page.keyboard.press("Escape");
      else await dialog.getByRole("button", { name: "Close preview" }).click();
      await dialog.waitFor({ state: "detached" });
      assert(await cta.evaluate((e) => document.activeElement === e));
      console.log(
        width +
          "px preview, zoom, fullscreen, close and exact PDF download passed.",
      );
    }
    // Exercise a different configured URL and a multipage PDF without changing development records.
    const fixture = await PDFDocument.create();
    for (let i = 1; i <= 4; i++)
      fixture
        .addPage([510, 680])
        .drawText("Resume preview validation page " + i, { x: 50, y: 600 });
    const bytes = Buffer.from(await fixture.save());
    const path = "/media/resume-preview-fixture.pdf";
    await page.route("**/api/site", (r) =>
      r.fulfill({
        json: { ...site, resume: [{ ...site.resume[0], file: path }] },
      }),
    );
    let bad = true,
      release;
    const gate = new Promise((r) => (release = r));
    await page.route("**" + path, async (r) => {
      await gate;
      await r.fulfill({
        contentType: "application/pdf",
        body: bad ? Buffer.from("Invalid document") : bytes,
      });
    });
    await page.goto(base);
    await cta.click();
    await dialog.getByRole("status").waitFor();
    release();
    await dialog.getByRole("alert").waitFor();
    bad = false;
    await dialog.getByRole("button", { name: "Try again" }).click();
    await dialog.locator("canvas").first().waitFor();
    assert.equal(await dialog.locator(".resumeSheet").count(), 4);
    await dialog.locator(".resumeSheet").last().scrollIntoViewIfNeeded();
    await dialog.locator(".resumeSheet").last().locator("canvas").waitFor();
    assert(
      await dialog.locator(".resumeScroll").evaluate((e) => e.scrollTop > 0),
    );
    const done = page.waitForEvent("download");
    await dialog.getByRole("link", { name: "Download PDF" }).click();
    assert.deepEqual(await fs.readFile(await (await done).path()), bytes);
    assert.deepEqual(errors, []);
    console.log(
      "Loading, invalid PDF, retry, changed source, four-page scrolling and fixture download passed.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
