const { chromium } = require("../.local/qa/node_modules/playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const base = process.env.PUBLIC_BASE_URL;
  assert.equal(new URL(base).hostname, "localhost");
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage();
    const failures = [];
    page.on("pageerror", (e) => failures.push(e.message));
    page.setDefaultTimeout(7000);
    const data = await (await fetch(base + "/api/site")).json();
    let checks = 0;
    async function sizes(label) {
      for (const width of [320, 390, 768, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        const offending = await page.evaluate(() =>
          document.documentElement.scrollWidth > innerWidth
            ? [...document.querySelectorAll("body *")]
                .filter(
                  (x) =>
                    x.getBoundingClientRect().right > innerWidth + 1 &&
                    getComputedStyle(x).position !== "fixed",
                )
                .slice(0, 9)
                .map(
                  (x) =>
                    x.tagName +
                    "." +
                    x.className +
                    "=" +
                    Math.round(x.getBoundingClientRect().right),
                )
            : [],
        );
        if (
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          )
        )
          failures.push(label + " " + width + " " + offending.join(", "));
        checks++;
      }
    }
    for (const path of [
      "/",
      "/projects",
      ...data.projects.map((p) => "/projects/" + p.slug),
      "/write-review",
      "/privacy",
      "/terms",
      "/admin/login",
    ]) {
      await page.goto(base + path);
      await page.locator("main h1,main h2").first().waitFor();
      await sizes(path);
    }
    await page.locator("[name=email]").fill(process.env.ADMIN_EMAIL);
    await page
      .locator("[name=password]")
      .fill(process.env.ADMIN_INITIAL_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.locator(".metricGrid").waitFor();
    await sizes("Dashboard");
    const modules = await page
      .locator(".navGroup button")
      .evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label")));
    for (const title of modules.filter((x) => x !== "Dashboard")) {
      await page
        .locator(".navGroup")
        .getByRole("button", { name: title, exact: true })
        .click();
      await page.locator("main h1").filter({ hasText: title }).waitFor();
      await page
        .getByText("Loading…", { exact: true })
        .waitFor({ state: "hidden" });
      await sizes(title);
      const edit = page
        .locator(".cmsLibrary button")
        .filter({ hasText: /^(Edit|Moderate|Read enquiry|Replace)$/ })
        .first();
      if (await edit.count()) {
        await edit.click();
        await sizes(title + " editor");
      }
    }
    if (failures.length) {
      console.log([...new Set(failures)].slice(0, 30));
      process.exitCode = 1;
    } else console.log(checks + " responsive page/width checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
