const { chromium } = require("../.local/qa/node_modules/playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const base = process.env.PUBLIC_BASE_URL;
  assert.equal(base, "http://localhost:1707");
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(10000);
    const site = await (await fetch(base + "/api/site")).json();
    const live = site.projects.filter((x) =>
      x.thumbnail?.startsWith("/original/live-projects/"),
    );
    assert.equal(live.length, 4);
    assert.equal(
      site.projects.filter((x) =>
        /^\/original\/(voice-assistant|portfolio|store-management)\.png$/.test(
          x.thumbnail,
        ),
      ).length,
      3,
    );
    for (const width of [390, 768, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      await p.goto(base);
      await p.locator(".personLayer svg").waitFor();
      await p.locator(".workShot img").first().scrollIntoViewIfNeeded();
      await p
        .locator(".workShot img")
        .evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode())));
      await p.evaluate(() => scrollTo(0, 0));
      await p.waitForTimeout(150);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const head = await p.locator(".personLayer").boundingBox(),
        plane = await p.locator(".glassPlane").boundingBox();
      assert(head.y < plane.y - 12);
      await p.screenshot({ path: "validation/public-" + width + ".png" });
      if (width === 1440) {
        await p
          .locator("#projects")
          .screenshot({ path: "validation/project-showcase.png" });
        await p
          .locator("#certificates")
          .screenshot({ path: "validation/certificates.png" });
      }
      for (const c of await p.locator(".credentialCard").all()) {
        assert(await c.getByRole("link", { name: "View certificate" }).count());
        assert(await c.locator("a[download]").count());
        assert(
          await c
            .locator("img")
            .evaluate((i) => getComputedStyle(i).objectFit === "contain"),
        );
      }
      for (const proj of live) {
        await p.goto(base + "/projects/" + proj.slug);
        await p.locator(".caseGallery>a img").evaluate((i) => i.decode());
        assert(
          await p
            .getByRole("heading", { name: proj.title, exact: true })
            .isVisible(),
        );
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        if (proj === live[0])
          await p.screenshot({ path: "validation/detail-" + width + ".png" });
      }
    }
    const slow = await b.newPage();
    let release;
    const wait = new Promise((r) => (release = r));
    await slow.route("**/api/site", async (r) => {
      await wait;
      await r.continue();
    });
    await slow.goto(base, { waitUntil: "domcontentloaded" });
    await slow.locator(".studioLoader img").waitFor();
    release();
    await slow.locator(".hero").waitFor();
    assert.equal(await slow.locator(".studioLoader").count(), 0);
    console.log(
      "Passed: four captured thumbnails and detail pages, three original project images, pop-out geometry, separate certificate actions and loader lifecycle. Visual captures at 390, 768 and 1440px.",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
