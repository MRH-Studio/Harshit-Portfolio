import assert from "node:assert/strict";
import fs from "node:fs/promises";
const base = process.env.PUBLIC_BASE_URL;
assert.equal(process.env.MONGODB_DB_NAME, "portfolio_dev");
assert.equal(new URL(base).hostname, "localhost");
const headers = { origin: base };
async function req(path, body, method) {
  const r = await fetch(base + "/api/" + path, {
    headers: {
      ...headers,
      ...(body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
    },
    method: method || (body ? "POST" : "GET"),
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  const d = await r.json();
  assert(r.ok, d.error);
  if (path === "login") {
    headers.cookie = r.headers.get("set-cookie").split(";")[0];
    headers["X-CSRF-Token"] = d.csrf;
  }
  return d;
}
await req("login", {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_INITIAL_PASSWORD,
});
const file = ".local/persistence-fixture.json";
if (process.argv[2] === "prepare") {
  const original = (await req("admin/records/resume")).items[0];
  const upload = new FormData();
  upload.set("folder", "resumes");
  upload.set(
    "file",
    new Blob([await fs.readFile("public/Resume.pdf")], {
      type: "application/pdf",
    }),
    "resume.pdf",
  );
  const saved = await req("admin/media", upload);
  await fs.writeFile(file, JSON.stringify({ original, saved }));
  await req("admin/records/resume/" + original._id, {
    ...original,
    file: saved.url,
  });
  console.log("Persistent resume fixture prepared.");
} else {
  const { original, saved } = JSON.parse(await fs.readFile(file));
  assert.equal((await req("site")).resume[0].file, saved.url);
  const response = await fetch(base + saved.url);
  assert(response.ok);
  assert.deepEqual(
    Buffer.from(await response.arrayBuffer()),
    await fs.readFile("public/Resume.pdf"),
  );
  await req("admin/records/resume/" + original._id, original);
  await req("admin/records/media/" + saved._id, undefined, "DELETE");
  await fs.unlink(file);
  console.log(
    "Resume content and uploaded PDF survived container replacement. Original restored.",
  );
}
await req("admin/logout", {});
