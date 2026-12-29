const { chromium } = require("../.local/qa/node_modules/playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const base = process.env.PUBLIC_BASE_URL;
    await page.goto(base);
    await page.getByRole("heading", { name: "Hi, I’m Harshit" }).waitFor();
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "public overflow " + width,
      );
      if ([390, 1440].includes(width))
        await page.screenshot({ path: "validation/public-" + width + ".png" });
    }
    await page.getByRole("button", { name: "Switch theme" }).click();
    await page.reload();
    await page.locator("html[data-theme=light]").waitFor();
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      "light",
    );
    await page.goto(base + "/projects");
    await page.getByPlaceholder("Search projects").fill("Voice");
    await page
      .getByRole("link", { name: "AI Voice Assistant", exact: true })
      .click();
    await page.getByRole("heading", { name: "AI Voice Assistant" }).waitFor();
    await page.getByRole("button", { name: "Switch theme" }).click();
    await page.goto(base + "/admin/login");
    await page.locator("[name=email]").fill(process.env.ADMIN_EMAIL);
    await page
      .locator("[name=password]")
      .fill(process.env.ADMIN_INITIAL_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByRole("heading", { name: "Dashboard" }).waitFor();
    await page.getByText("Published projects", { exact: true }).waitFor();
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "admin overflow " + width,
      );
      if ([390, 1440].includes(width))
        await page.screenshot({ path: "validation/admin-" + width + ".png" });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Administration menu" }).click();
    await page
      .locator("aside")
      .getByRole("button", { name: "Projects", exact: true })
      .click();
    await page.getByRole("button", { name: "Add record" }).waitFor();
    const previous = page
      .locator("article")
      .filter({ hasText: "Browser validation" });
    if (await previous.count()) {
      page.once("dialog", (dialog) => dialog.accept());
      await previous.locator("summary").click();
      await previous.getByRole("button", { name: "Delete" }).click();
      await previous.waitFor({ state: "hidden" });
    }
    await page.getByRole("button", { name: "Add record" }).click();
    await page.locator("[name=title]").fill("Browser validation");
    await page.locator("[name=slug]").fill("browser-validation");
    await page.getByRole("button", { name: "Publish changes" }).click();
    const card = page
      .locator("article")
      .filter({ hasText: "Browser validation" });
    await card.waitFor();
    await card.getByRole("button", { name: "Edit", exact: true }).click();
    await page.locator("[name=summary]").fill("Mobile editor verification");
    await page.getByRole("button", { name: "Publish changes" }).click();
    await card.waitFor();

    page.once("dialog", (dialog) => dialog.accept());
    await card.locator("summary").click();
    await card.getByRole("button", { name: "Delete" }).click();
    await card.waitFor({ state: "hidden" });
    for (const title of [
      "Profile",
      "MRH Studio branding",
      "Capability categories",
      "Individual skills",
      "Services",
      "Certificates & achievements",
      "Review moderation",
      "Google Sheets",
      "Contact enquiries",
      "Résumé",
      "Media library",
      "Navigation & sections",
      "Appearance",
      "SEO & metadata",
      "General settings",
      "Administrator security",
      "Activity logs",
    ]) {
      await page.getByRole("button", { name: "Administration menu" }).click();
      await page
        .locator("aside")
        .getByRole("button", { name: title, exact: true })
        .click();
      await page
        .getByRole("heading", { name: title, exact: true, level: 1 })
        .waitFor();
      await page
        .getByText("Loading…", { exact: true })
        .waitFor({ state: "hidden" });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "mobile overflow " + title,
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "Public and admin layout checks passed at all six widths. Theme, search, detail, login and mobile project CRUD passed.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
