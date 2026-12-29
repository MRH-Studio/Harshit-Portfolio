const { chromium } = require("../.local/qa/node_modules/playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const base = process.env.PUBLIC_BASE_URL;
  assert.equal(base, "http://localhost:1707");
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const page = await browser.newPage();
    await page.goto(base);
    await page.locator(".hero .personLayer svg image").waitFor();
    const dir = "validation/hero";
    fs.mkdirSync(dir, { recursive: true });
    for (const width of [280, 320, 360, 390, 414, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(120);
      const measure = () =>
        page.evaluate(() => {
          const q = (s) => document.querySelector(s),
            rect = (e) => e.getBoundingClientRect(),
            hero = q(".hero"),
            toolbar = q(".heroButtons"),
            portrait = q(".personLayer svg"),
            image = portrait.querySelector("image"),
            matrix = portrait.getScreenCTM();
          const point = (x, y) => new DOMPoint(x, y).matrixTransform(matrix),
            box = (x1, y1, x2, y2) => {
              const p = point(x1, y1),
                r = point(x2, y2);
              return { left: p.x, top: p.y, right: r.x, bottom: r.y };
            };
          const face = box(285, 170, 642, 697),
            shoulders = box(4, 680, 791, 860),
            caption = rect(q(".portraitScene figcaption")),
            plane = rect(q(".glassPlane")),
            stage = rect(q(".portraitStage")),
            scene = rect(q(".portraitScene"));
          const buttons = [...toolbar.children].map(rect),
            social = rect(q(".heroSocial .socials")),
            brand = rect(q(".portfolioHeader>a")),
            theme = rect(q('[aria-label="Switch theme"]')),
            menu = rect(q(".portfolioHeader>.mobile"));
          const center = (r) => r.top + r.height / 2;
          return {
            overflow: document.documentElement.scrollWidth > innerWidth,
            nav:
              !menu.width ||
              (Math.abs(center(theme) - center(menu)) < 2 &&
                Math.abs(center(brand) - center(menu)) < 3 &&
                brand.right <= theme.left &&
                theme.right <= menu.left),
            ctas:
              buttons.every(
                (b) =>
                  Math.abs(b.height - buttons[0].height) <= 1 &&
                  b.left >= 0 &&
                  b.right <= innerWidth + 1,
              ) &&
              Boolean(toolbar.querySelector("button.resumeButton.outline svg")),
            social: social.top >= Math.max(...buttons.map((b) => b.bottom)),
            portrait:
              image.getAttribute("href") &&
              stage.height > 150 &&
              face.top < plane.top &&
              face.top >= scene.top - 12 &&
              shoulders.left >= 0 &&
              shoulders.right <= innerWidth,
            clear:
              caption.left >= face.right ||
              caption.right <= face.left ||
              caption.top >= face.bottom ||
              caption.bottom <= face.top,
            stack: innerWidth > 1050 || caption.top >= stage.bottom - 2,
            clipped: [
              ...hero.querySelectorAll("a,h1,h3,figcaption,.heroCounts span"),
            ].some(
              (e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1,
            ),
            height: Math.ceil(rect(hero).bottom + 12),
          };
        });
      let result = await measure();
      for (const key of ["nav", "ctas", "social", "portrait", "clear", "stack"])
        assert(result[key], width + "px " + key + " " + JSON.stringify(result));
      assert(
        !result.overflow && !result.clipped,
        width + "px overflow or clipped content",
      );
      if (width <= 1050) {
        await page.getByRole("button", { name: "Open navigation" }).click();
        assert((await measure()).nav, width + "px open nav alignment");
        await page.getByRole("button", { name: "Close navigation" }).click();
      }
      await page.screenshot({
        path: dir + "/" + width + ".png",
        clip: { x: 0, y: 0, width, height: result.height },
        animations: "disabled",
      });
      console.log(width + "px passed");
    }
    const downloaded = page.waitForEvent("download");
    await page.locator(".resumeButton").click();
    await page.getByRole("link", { name: "Download PDF" }).click();
    assert((await downloaded).suggestedFilename().endsWith(".pdf"));
    console.log("Résumé download passed.");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
