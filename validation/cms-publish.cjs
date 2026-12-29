const { chromium } = require("../.local/qa/node_modules/playwright-core");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const base = process.env.PUBLIC_BASE_URL;
assert.equal(base, "http://localhost:1707");
assert.equal(process.env.MONGODB_DB_NAME, "portfolio_dev");
const docker = ["--host", "npipe:////./pipe/docker_engine"];
const app = "mrh-portfolio-dev-app-1";
const mongo = (code, input) =>
  execFileSync(
    "docker",
    [
      ...docker,
      "exec",
      "-i",
      app,
      "node",
      "--input-type=module",
      "-e",
      'import {MongoClient,BSON} from "mongodb";import fs from "node:fs";if(process.env.MONGODB_DB_NAME!=="portfolio_dev")throw Error("Expected isolated database");const c=await MongoClient.connect(process.env.MONGODB_URI);const db=c.db("portfolio_dev");try{' +
        code +
        "}finally{await c.close()}",
    ],
    { input, encoding: "utf8", windowsHide: true },
  ).trim();
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const uploads = [];
  let ctx, page;
  const original = mongo(
    'const docs={};for(const t of ["profile","branding","loading","navigation"])docs[t]=await db.collection(t).findOne(t==="navigation"?{section:"about"}:{});console.log(BSON.EJSON.stringify(docs,{relaxed:false}))',
  );
  try {
    ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    await page.goto(base + "/admin/login");
    await page.locator("[name=email]").fill(process.env.ADMIN_EMAIL);
    await page
      .locator("[name=password]")
      .fill(process.env.ADMIN_INITIAL_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.locator(".metricGrid").waitFor();
    const go = (title) =>
      page
        .locator(".navGroup")
        .getByRole("button", { name: title, exact: true })
        .click();
    async function publish() {
      const response = page.waitForResponse(
        (r) =>
          r.url().includes("/api/admin/records/") &&
          r.request().method() === "POST",
      );
      await page.getByRole("button", { name: "Publish changes" }).click();
      const r = await response;
      assert(r.ok(), await r.text());
    }
    async function upload(label, path, crop) {
      const done = page.waitForResponse(
        (r) =>
          r.url().endsWith("/api/admin/media") &&
          r.request().method() === "POST",
      );
      await page
        .getByLabel("Upload " + label, { exact: true })
        .setInputFiles(path);
      if (crop) {
        await page.getByLabel("Crop zoom").fill("112");
        await page.getByRole("button", { name: "Apply crop" }).click();
      }
      const d = await (await done).json();
      assert(d.url, d.error);
      uploads.push(d.url);
      await page.waitForFunction(
        ([name, url]) =>
          document.querySelector('input[name="' + name + '"]').value === url,
        [crop ? "photo" : "logo", d.url],
      );
      return d.url;
    }
    await go("Profile");
    const portrait = await upload(
      "Profile photograph",
      "src/assets/developer-photo.jpg",
      true,
    );
    await publish();
    await go("MRH Studio branding");
    const logo = await upload(
      "Primary website logo",
      "src/assets/portfolio.png",
      false,
    );
    await publish();
    await go("Loading screen");
    await page.locator("[name=title]").fill("Loading acceptance");
    await page.locator("[name=subtitle]").fill("Local preview check");
    await page.locator("[name=animation]").selectOption("Orbit");
    await page.locator("[name=enabled]").check();
    assert(await page.locator(".loaderSample .motionOrbit").isVisible());
    await publish();
    await go("Navigation & sections");
    await page
      .locator(".cmsLibrary article")
      .filter({
        has: page.getByRole("heading", { name: "About", exact: true }),
      })
      .getByRole("button", { name: "Edit" })
      .click();
    await page.locator("[name=heading]").fill("About publication check");
    await page.getByRole("button", { name: "Save draft" }).click();
    await page.getByText("Draft saved.", { exact: true }).waitFor();
    const publicSite = async () =>
      await (await fetch(base + "/api/site")).json();
    assert.notEqual(
      (await publicSite()).navigation.find((x) => x.section === "about")
        .heading,
      "About publication check",
    );
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await page
      .frameLocator('[title="Website draft preview"]')
      .getByRole("heading", { name: "About publication check" })
      .waitFor();
    await publish();
    async function verify() {
      const fresh = await browser.newContext();
      try {
        const p = await fresh.newPage();
        let unblock;
        const gate = new Promise((r) => (unblock = r));
        await p.route("**/api/site", async (route) => {
          await gate;
          await route.continue();
        });
        await p.goto(base, { waitUntil: "domcontentloaded" });
        await p.locator(".studioLoader").waitFor();
        assert.equal(
          await p.locator(".studioLoader strong").innerText(),
          "Loading acceptance",
        );
        assert.equal(
          await p.locator(".studioLoader img").getAttribute("src"),
          logo,
        );
        unblock();
        await p
          .getByRole("heading", { name: "About publication check" })
          .waitFor();
        for (const sel of [
          "header .brand img",
          "footer .brand img",
          "figcaption .brand img",
          ".brandCard .brand img",
          "link[rel=icon]",
          'meta[property="og:image"]',
        ]) {
          const attr = sel.startsWith("link")
            ? "href"
            : sel.startsWith("meta")
              ? "content"
              : "src";
          assert(
            (await p.locator(sel).first().getAttribute(attr)).endsWith(logo),
            sel,
          );
        }
        assert.equal(
          await p.locator(".portraitFrame img").getAttribute("src"),
          portrait,
        );
        await p.goto(base + "/admin/login");
        assert.equal(
          await p.locator(".login .brand img").getAttribute("src"),
          logo,
        );
        await page.reload();
        await page.locator(".adminBrand img").waitFor();
        assert.equal(
          await page.locator(".adminBrand img").getAttribute("src"),
          logo,
        );
      } finally {
        await fresh.close();
      }
    }
    await verify();
    execFileSync("docker", [...docker, "restart", app], { windowsHide: true });
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(base + "/health")).ok) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 500));
    }
    await verify();
    console.log(
      "Crop, upload, inherited branding, loading, saved draft, preview, publication, fresh browser and restart persistence passed.",
    );
  } finally {
    try {
      mongo(
        'const docs=BSON.EJSON.parse(fs.readFileSync(0,"utf8"),{relaxed:false});for(const [t,d] of Object.entries(docs))await db.collection(t).replaceOne({_id:d._id},d);',
        original,
      );
      if (page) {
        for (const url of uploads)
          await page.evaluate(async (u) => {
            const r = await fetch("/api/admin/records/media/" + u.slice(7), {
              method: "DELETE",
              headers: { "X-CSRF-Token": sessionStorage.csrf },
            });
            if (!r.ok) throw Error("Fixture cleanup failed " + r.status);
          }, url);
      }
      console.log("Original records and media restored.");
    } finally {
      await browser.close();
    }
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
