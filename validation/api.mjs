import assert from "node:assert/strict";
import fs from "node:fs/promises";
const base = process.env.PUBLIC_BASE_URL,
  headers = { Origin: base };
assert.match(base, /^http:\/\/localhost:\d+$/);
assert.equal(process.env.MONGODB_DB_NAME, "portfolio_dev");
async function request(path, body, status = 200, method) {
  const r = await fetch(base + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      ...headers,
      ...(body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
    },
    body:
      body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json();
  assert.equal(r.status, status, path + " " + JSON.stringify(d).slice(0, 80));
  return [d, r];
}
await request("/health");
await request("/api/admin/dashboard", null, 401);
const [auth, r] = await request("/api/login", {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_INITIAL_PASSWORD,
});
headers.Cookie = r.headers.get("set-cookie").split(";")[0];
headers["X-CSRF-Token"] = auth.csrf;
const site = async () => (await request("/api/site"))[0];
const data = await site();
assert.equal(data.projects.length, 7);
assert.equal(data.certificates.length, 3);
for (const type of [
  "profile",
  "branding",
  "capabilities",
  "skills",
  "projects",
  "services",
  "certificates",
  "reviews",
  "enquiries",
  "resume",
  "media",
  "navigation",
  "appearance",
  "seo",
  "settings",
  "audit_logs",
])
  await request("/api/admin/records/" + type);
const suffix = Date.now(),
  msg = "Local validation " + suffix;
await request(
  "/api/reviews",
  {
    reviewer_name: "Test",
    review_text: msg,
    confirm: true,
    consent_to_publish: true,
    rating: 6,
  },
  400,
);
const review = {
  reviewer_name: "Local validation",
  review_text: msg,
  confirm: true,
  consent_to_publish: true,
  rating: 4,
  reviewer_email: "qa@example.test",
};
await request("/api/reviews", review, 201);
await request("/api/reviews", review, 409);
assert(!(await site()).reviews.some((r) => r.review_text === msg));
const rec = (await request("/api/admin/records/reviews?q=" + suffix))[0]
  .items[0];
await request("/api/admin/records/reviews/" + rec._id, { status: "approved" });
assert(
  (await site()).reviews.some(
    (r) => r.review_text === msg && !("reviewer_email" in r),
  ),
);
await request("/api/admin/records/reviews/" + rec._id, null, 200, "DELETE");
await request(
  "/api/enquiries",
  {
    name: "QA",
    email: "qa@example.test",
    service: data.services[0].slug,
    subject: msg,
    message: "Isolated development test",
  },
  201,
);
const enq = (await request("/api/admin/records/enquiries?q=" + suffix))[0]
  .items[0];
await request("/api/admin/records/enquiries/" + enq._id, { read: true });
await request("/api/admin/records/enquiries/" + enq._id, null, 200, "DELETE");
const upload = new FormData();
upload.set("folder", "certificates");
upload.set(
  "file",
  new Blob([await fs.readFile("src/assets/certificates/python.pdf")], {
    type: "application/pdf",
  }),
  "certificate.pdf",
);
const [m] = await request("/api/admin/media", upload);
assert.equal((await fetch(base + m.url)).status, 200);
await request("/api/admin/records/certificates", {
  title: msg,
  file: m.url,
  visible: true,
});
const cert = (await request("/api/admin/records/certificates?q=" + suffix))[0]
  .items[0];
await request("/api/admin/records/media/" + m._id, null, 409, "DELETE");
await request(
  "/api/admin/records/certificates/" + cert._id,
  null,
  200,
  "DELETE",
);
await request("/api/admin/records/media/" + m._id, null, 200, "DELETE");
const [integration] = await request("/api/admin/integration");
const prefs = {
  enabled: integration.enabled,
  submission: integration.submission,
  interval: integration.interval,
  defaultMessage: integration.defaultMessage,
};
try {
  await request("/api/admin/integration/preferences", {
    ...prefs,
    defaultMessage: msg,
  });
  assert.equal((await site()).reviewForm.message, msg);
  await request(
    "/api/admin/integration/test",
    {
      url: "https://docs.google.com/spreadsheets/d/1Mi3J-jzYrsT5xmJPJPJxbIIVNFihNNyYuDCc_v6i-G4/edit",
      tab: "Reviews",
    },
    503,
  );
  assert.equal((await site()).projects.length, 7);
} finally {
  await request("/api/admin/integration/preferences", prefs);
}

await request("/api/admin/logout", {});
await request("/api/admin/session", null, 401);
console.log(
  "Database, access control, moderation, duplicate detection, enquiries, media and certificate checks passed.",
);
