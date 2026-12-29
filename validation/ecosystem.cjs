const { chromium } = require("../.local/qa/node_modules/playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const base = "http://localhost:1707";
(async () => {
  const site = await (await fetch(base + "/api/site")).json();
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    async function audit() {
      const bad = await p.locator("a[href]").evaluateAll((links) =>
        links
          .filter((a) => {
            if (["mailto:", "tel:"].includes(a.protocol))
              return Boolean(a.target);
            if (/^https?:$/.test(a.protocol) && a.origin !== location.origin)
              return a.target !== "_blank" || a.rel !== "noopener noreferrer";
            if (a.pathname.startsWith("/projects") || a.hash)
              return Boolean(a.target);
            return false;
          })
          .map((a) => a.href),
      );
      assert.deepEqual(bad, []);
    }
    for (const width of [390, 768, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      await p.goto(base);
      const img = p.locator("#mrh-ecosystem .ecosystemDiagram");
      await img.waitFor();
      await img.evaluate((i) => i.decode());
      const org = p.getByRole("link", {
        name: "MRH Studio organization GitHub",
        exact: true,
      });
      assert.equal(await org.count(), 3);
      assert.equal(
        await p
          .getByRole("link", { name: "Personal GitHub profile", exact: true })
          .count(),
        3,
      );
      await audit();
      assert.equal(await p.locator("header nav a[href='/#mrh-ecosystem']").count(), 0);
      assert.equal(await p.locator("#mrh-ecosystem h2").innerText(), "MRH Studio");
      const arrow = p.locator("#about dd").getByRole("link", { name: "Explore MRH Studio" });
      assert.equal(await arrow.getAttribute("title"), "Explore MRH Studio");
      assert.ok(await arrow.evaluate(a => {
        const text = a.parentNode.firstChild;
        const range = document.createRange();
        range.selectNodeContents(text);
        const last = Array.from(range.getClientRects()).at(-1);
        const icon = a.getBoundingClientRect();
        return icon.left >= last.right - 1 && icon.top < last.bottom && icon.bottom > last.top;
      }));
      await arrow.click();
      await p.waitForURL("**/#mrh-ecosystem");
      await p.waitForFunction(() => {
        const box = document
          .querySelector(".ecosystemDiagram")
          .getBoundingClientRect();
        return box.top >= 0 && box.top < innerHeight;
      });
      const bounds = await img.boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1);
      assert.ok(Math.abs(bounds.width / bounds.height - 900 / 520) < 0.01);
      assert.equal(
        await img.evaluate((i) => i.closest("section").nextElementSibling.id),
        "capabilities",
      );
      const frame = await img.screenshot();
      await p.waitForTimeout(370);
      assert.ok(
        !frame.equals(await img.screenshot()),
        "Animation must change rendered pixels",
      );
      console.log(
        width +
          "px: animation, navigation, social groups, external links passed",
      );
    }
    const served = Buffer.from(
      await (
        await fetch(base + "/original/ecosystem-motion.svg")
      ).arrayBuffer(),
    );
    assert.ok(
      served.equals(await fs.readFile("src/assets/ecosystem-motion.svg")),
    );
    for (const path of [
      "/projects",
      ...site.projects.map((row) => "/projects/" + row.slug),
    ]) {
      await p.goto(base + path);
      await p.locator("main").waitFor();
      await audit();
    }
    await p.goto(base);
    await p.getByRole("button", { name: "Download Resume" }).click();
    await p.getByRole("dialog", { name: "Resume preview" }).waitFor();
    await p.goto(base + "/admin/login");
    await p.locator("input[name=password]").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "All project routes, SVG bytes, resume dialog and admin login passed.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
