import { logoFor, brandBootstrap } from "./customization.js";
import express from "express";
import { MongoClient } from "mongodb";
import bcrypt from "bcryptjs";
import { randomUUID, randomBytes, createHmac } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import { forms, fields, clean, fail, string, singletons } from "./model.js";
import { migrate } from "./seed.js";
import { root, prepare, receive, saveMedia, removeMedia } from "./media.js";
import { settings, sheetAction, synchronize, exclusive } from "./sheets.js";

const env = process.env,
  base = new URL(env.PUBLIC_BASE_URL || "http://localhost:1707"),
  secret = env.SESSION_SECRET;
if (!env.MONGODB_URI || !env.MONGODB_DB_NAME || !secret || secret.length < 32)
  throw Error(
    "Set MongoDB connection, database name and a session secret of at least 32 characters.",
  );
const client = new MongoClient(env.MONGODB_URI, {
  serverSelectionTimeoutMS: 5000,
  maxPoolSize: 8,
});
await client.connect();
const db = client.db(env.MONGODB_DB_NAME),
  col = (name) => db.collection(name);
await prepare();
await Promise.all([
  ...["projects", "services"].map((t) =>
    col(t).createIndex({ slug: 1 }, { unique: true }),
  ),
  col("admins").createIndex({ email: 1 }, { unique: true }),
  col("sessions").createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
  col("limits").createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
  col("reviews").createIndex({ sheetKey: 1, review_id: 1 }, { unique: true }),
  col("reviews").createIndex({ dedup: 1 }, { unique: true, sparse: true }),
  col("reviews").createIndex({ sheetKey: 1, status: 1, consent_to_publish: 1 }),
  col("audit_logs").createIndex({ at: 1 }, { expireAfterSeconds: 90 * 86400 }),
  col("enquiries").createIndex({ createdAt: -1 }),
  ...Object.keys(forms).map((t) =>
    col(t).createIndex({ visible: 1, order: 1 }),
  ),
]);
await migrate(db);
await col("branding").updateOne(
  { _id: "branding-0", logo: { $exists: false } },
  { $set: { logo: "/original/studio-mark.svg" } },
);
if (!(await col("admins").findOne({}))) {
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.ADMIN_EMAIL || "") ||
    !env.ADMIN_INITIAL_PASSWORD ||
    env.ADMIN_INITIAL_PASSWORD.length < 12 ||
    Buffer.byteLength(env.ADMIN_INITIAL_PASSWORD) > 72
  )
    throw Error(
      "Set a valid initial administrator email and a password of 12–72 bytes.",
    );
  await col("admins").updateOne(
    { _id: "owner" },
    {
      $setOnInsert: {
        email: env.ADMIN_EMAIL.toLowerCase().trim(),
        password: await bcrypt.hash(env.ADMIN_INITIAL_PASSWORD, 12),
      },
    },
    { upsert: true },
  );
}
const app = express(),
  fingerprint = (s) => createHmac("sha256", secret).update(s).digest("hex"),
  now = () => new Date().toISOString();
const audit = (action, record = "") =>
  col("audit_logs").insertOne({ at: new Date(), action, record });
const visible = { visible: true };
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "SAMEORIGIN",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; frame-src 'self' https:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'",
  });
  if (req.path.startsWith("/admin") || req.path.startsWith("/api"))
    res.set({
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    });
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    req.headers.origin !== base.origin
  )
    return res.status(403).json({ error: "Invalid request origin." });
  next();
});
app.use(express.json({ limit: "128kb" }));
async function limit(key, max, seconds) {
  const window = Math.floor(Date.now() / (seconds * 1000));
  const hit = await col("limits").findOneAndUpdate(
    { _id: fingerprint(key + ":" + window) },
    {
      $inc: { count: 1 },
      $setOnInsert: { expires: new Date((window + 1) * seconds * 1000) },
    },
    { upsert: true, returnDocument: "after" },
  );
  if (hit.count > max) fail("Too many attempts. Try again later.", 429);
}
const email = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
app.get("/health", async (req, res) => {
  await db.command({ ping: 1 });
  res.json({ status: "healthy" });
});
app.get("/media/:id", async (req, res) => {
  const f = await col("media").findOne({ _id: req.params.id });
  if (!f) fail("File not found.", 404);
  if (f.mime === "image/svg+xml") {
    res.set("Content-Security-Policy", "sandbox; default-src 'none'; style-src 'unsafe-inline'");
    res.set("X-Content-Type-Options", "nosniff");
  }
  res
    .type(f.mime)
    .set("Cache-Control", "no-cache")
    .sendFile(path.join(root, f.stored));
});
app.use("/original", express.static("src/assets", { index: false }));
app.use("/assets", express.static("dist/assets"));
for (const file of ["Resume.pdf", "Harshit.ico"])
  app.get("/" + file, (req, res) => res.sendFile(path.resolve("dist", file)));
const reviewFilter = (cfg) => ({
  sheetKey: cfg.key || "",
  status: "approved",
  consent_to_publish: true,
  deleted: { $ne: true },
});
const publicReview = {
  _id: 0,
  reviewer_name: 1,
  designation: 1,
  company: 1,
  rating: 1,
  review_text: 1,
  created_at: 1,
  project_slug: 1,
  service_slug: 1,
  avatar_url: 1,
  admin_reply: 1,
};
app.get("/api/site", async (req, res) => {
  const site = Object.fromEntries(
    await Promise.all(
      Object.keys(forms).map(async (k) => [
        k,
        await col(k)
          .find(visible, { projection: { draft: 0 } })
          .sort({ order: 1, _id: 1 })
          .toArray(),
      ]),
    ),
  );
  const cfg = await settings(db);
  site.reviews = await col("reviews")
    .find(reviewFilter(cfg), { projection: publicReview })
    .sort({ featured: -1, created_at: -1 })
    .toArray();
  site.reviewForm = { enabled: cfg.submission, message: cfg.defaultMessage };
  for (const rec of site.settings) {
    delete rec.notificationEmail;
    delete rec.notifications;
  }
  if (!site.settings[0]?.replies)
    for (const r of site.reviews) delete r.admin_reply;
  res.json(site);
});
app.post("/api/reviews", async (req, res) => {
  const cfg = await settings(db);
  if (!cfg.submission) fail("Review submissions are closed.", 403);
  await limit("review:" + req.ip, 6, 3600);
  const b = req.body,
    r = {};
  for (const k of [
    "reviewer_name",
    "reviewer_email",
    "designation",
    "company",
    "project_slug",
    "service_slug",
    "review_text",
  ])
    r[k] = string(b[k] ?? "", k === "review_text" ? 6000 : 200);
  if (
    b.website ||
    !r.reviewer_name ||
    !r.review_text ||
    !Number.isInteger(b.rating) ||
    b.rating < 1 ||
    b.rating > 5 ||
    b.consent_to_publish !== true ||
    b.confirm !== true ||
    (r.reviewer_email && !email(r.reviewer_email))
  )
    fail("Confirm your review, rating and consent.");
  const id = randomUUID(),
    at = now();
  await col("reviews").insertOne({
    ...r,
    _id: id,
    review_id: id,
    rating: b.rating,
    created_at: at,
    updated_at: at,
    consent_to_publish: true,
    originalConsent: true,
    status: "pending",
    featured: false,
    source: "website",
    sheetKey: cfg.key || "",
    dirty: true,
    dedup: fingerprint(
      [cfg.key, r.reviewer_name, r.reviewer_email, r.review_text]
        .join("\n")
        .toLowerCase(),
    ),
  });
  res
    .status(201)
    .json({ message: "Thank you. Your review is awaiting moderation." });
});
app.post("/api/enquiries", async (req, res) => {
  await limit("contact:" + req.ip, 8, 3600);
  const b = req.body,
    r = {};
  for (const k of [
    "name",
    "email",
    "phone",
    "subject",
    "service",
    "budget",
    "message",
  ])
    r[k] = string(b[k] ?? "", k === "message" ? 6000 : 240);
  if (
    b.website ||
    !r.name ||
    !email(r.email) ||
    !r.subject ||
    !r.message ||
    !(await col("services").findOne({ slug: r.service, visible: true }))
  )
    fail("Enter a name, email, subject, available service and message.");
  await col("enquiries").insertOne({
    ...r,
    _id: randomUUID(),
    read: false,
    createdAt: new Date(),
  });
  const cfg = await col("settings").findOne({});
  if (cfg?.notifications && cfg.notificationEmail && env.SMTP_HOST) {
    try {
      await nodemailer
        .createTransport({
          host: env.SMTP_HOST,
          port: Number(env.SMTP_PORT || 465),
          secure: env.SMTP_PORT !== "587",
          requireTLS: true,
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
        })
        .sendMail({
          from: env.SMTP_FROM,
          to: cfg.notificationEmail,
          replyTo: r.email,
          subject: "Portfolio enquiry",
          text: [r.name, r.service, r.subject, r.message].join("\n"),
        });
    } catch {
      await audit("Enquiry email delivery failed");
    }
  }
  res.status(201).json({ message: "Your enquiry has been received." });
});
const cookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: base.protocol === "https:",
  path: "/",
};
app.post("/api/login", async (req, res) => {
  await limit("login:" + req.ip, 12, 900);
  const address = string(req.body.email, 254).toLowerCase(),
    pass = passwordText(req.body.password);
  await limit("login-email:" + address, 12, 900);
  const admin = await col("admins").findOne({ email: address });
  const valid = await bcrypt.compare(pass, admin?.password || dummy);
  if (!admin || !valid) fail("Email or password is incorrect.", 401);
  const token = randomBytes(32).toString("hex"),
    csrf = randomBytes(24).toString("hex");
  await col("sessions").insertOne({
    _id: fingerprint(token),
    admin: admin._id,
    csrf,
    expires: new Date(Date.now() + 8 * 3600000),
  });
  res.cookie("portfolio_session", token, { ...cookie, maxAge: 8 * 3600000 });
  await audit("Administrator signed in");
  res.json({ csrf });
});
function passwordText(v) {
  if (typeof v !== "string" || Buffer.byteLength(v) > 128)
    fail("Invalid password.");
  return v;
}
const dummy = await bcrypt.hash(randomUUID(), 12);
app.use("/api/admin", async (req, res, next) => {
  const token = /(?:^|;\s*)portfolio_session=([a-f0-9]{64})(?:;|$)/.exec(
    req.headers.cookie || "",
  )?.[1];
  req.session =
    token &&
    (await col("sessions").findOne({
      _id: fingerprint(token),
      expires: { $gt: new Date() },
    }));
  if (!req.session) fail("Sign in to continue.", 401);
  if (req.method !== "GET" && req.get("X-CSRF-Token") !== req.session.csrf)
    fail("Invalid session token.", 403);
  next();
});
app.get("/api/admin/session", (req, res) =>
  res.json({ csrf: req.session.csrf }),
);
app.post("/api/admin/logout", async (req, res) => {
  await col("sessions").deleteOne({ _id: req.session._id });
  res.clearCookie("portfolio_session", cookie).json({ ok: true });
});
app.post("/api/admin/password", async (req, res) => {
  await limit("password:" + req.session.admin, 6, 900);
  const a = await col("admins").findOne({ _id: req.session.admin });
  const p = passwordText(req.body.password);
  if (
    p.length < 12 ||
    Buffer.byteLength(p) > 72 ||
    !(await bcrypt.compare(passwordText(req.body.current), a.password))
  )
    fail(
      "Check your current password and choose a new password of 12–72 bytes.",
    );
  await col("admins").updateOne(
    { _id: a._id },
    { $set: { password: await bcrypt.hash(p, 12) } },
  );
  await col("sessions").deleteMany({ admin: a._id });
  await audit("Password changed");
  res.clearCookie("portfolio_session", cookie).json({ ok: true });
});
app.get("/api/admin/dashboard", async (req, res) => {
  const cfg = await settings(db),
    q = { sheetKey: cfg.key || "", deleted: { $ne: true } };
  const pairs = await Promise.all(
    [
      ["Projects", "projects", {}],
      ["Published projects", "projects", visible],
      ["Draft projects", "projects", { visible: false }],
      ["Capabilities", "capabilities", {}],
      ["Services", "services", {}],
      ["Certificates", "certificates", {}],
      ["Approved reviews", "reviews", reviewFilter(cfg)],
      ["Pending reviews", "reviews", { ...q, status: "pending" }],
      ["Unread enquiries", "enquiries", { read: false }],
    ].map(async ([label, type, filter]) => [
      label,
      await col(type).countDocuments(filter),
    ]),
  );
  const avg = await col("reviews")
    .aggregate([
      { $match: reviewFilter(cfg) },
      { $group: { _id: null, value: { $avg: "$rating" } } },
    ])
    .next();
  res.json({
    metrics: Object.fromEntries(pairs),
    rating: avg?.value ?? null,
    health: "Online",
    sync:
      cfg.lastError ||
      cfg.lastSuccess ||
      (cfg.key ? "Awaiting sync" : "Unconfigured"),
    activity: await col("audit_logs")
      .find()
      .sort({ at: -1 })
      .limit(8)
      .toArray(),
  });
});
app.get("/api/admin/integration", async (req, res) => {
  const cfg = await settings(db);
  res.json({
    ...cfg,
    pending: await col("reviews").countDocuments({
      sheetKey: cfg.key || "",
      dirty: true,
    }),
  });
});
app.post("/api/admin/integration/:action", async (req, res) => {
  const a = req.params.action;
  if (a === "sync") await synchronize(db);
  else await sheetAction(db, a, req.body);
  await audit("Google Sheets " + a);
  res.json({ ok: true });
});
app.get("/api/admin/account", async (req, res) => {
  const a = await col("admins").findOne({ _id: req.session.admin });
  res.json({
    email: a.email,
    sessions: await col("sessions").countDocuments({
      admin: a._id,
      expires: { $gt: new Date() },
    }),
  });
});
app.post("/api/admin/account", async (req, res) => {
  await limit("account:" + req.session.admin, 6, 900);
  const a = await col("admins").findOne({ _id: req.session.admin });
  if (!(await bcrypt.compare(passwordText(req.body.current), a.password)))
    fail("Verify your current password.", 403);
  if (req.body.email) {
    const address = string(req.body.email, 254).toLowerCase();
    if (!email(address)) fail("Invalid email.");
    await col("admins").updateOne({ _id: a._id }, { $set: { email: address } });
  }
  await col("sessions").deleteMany({
    admin: a._id,
    _id: { $ne: req.session._id },
  });
  await audit("Updated administrator account");
  res.json({ ok: true });
});
const types = new Set([
  ...Object.keys(forms),
  "media",
  "reviews",
  "enquiries",
  "audit_logs",
]);
app.param("type", (req, res, next, type) =>
  types.has(type)
    ? next()
    : next(Object.assign(new Error("Unknown collection."), { status: 404 })),
);
app.get("/api/admin/records/:type", async (req, res) => {
  const t = req.params.type,
    q = {},
    term = string(req.query.q || "", 120),
    filter = string(req.query.filter || "", 40);
  if (t === "reviews") {
    q.sheetKey = (await settings(db)).key || "";
    q.deleted = { $ne: true };
    if (filter) q.status = filter;
    if (req.query.rating) q.rating = Number(req.query.rating);
  } else if (t === "enquiries" && filter) q.read = filter === "read";
  else if (forms[t] && filter) q.visible = filter === "published";
  if (term) {
    const regex = {
      $regex: term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
    q.$or = [
      "title",
      "slug",
      "name",
      "subject",
      "reviewer_name",
      "review_text",
      "action",
    ].map((k) => ({ [k]: regex }));
  }
  const page = Math.max(
    1,
    Math.min(100000, Number.parseInt(req.query.page) || 1),
  );
  const sort =
    t === "reviews"
      ? { created_at: -1 }
      : t === "audit_logs"
        ? { at: -1 }
        : t === "enquiries"
          ? { createdAt: -1 }
          : t === "media"
            ? { updatedAt: -1 }
            : { order: 1, _id: 1 };
  res.json({
    items: await col(t)
      .find(q)
      .sort(sort)
      .skip((page - 1) * 20)
      .limit(20)
      .toArray(),
    total: await col(t).countDocuments(q),
  });
});
let editTail = Promise.resolve();
function edit(work) {
  const run = editTail.then(work);
  editTail = run.catch(() => {});
  return run;
}
app.post("/api/admin/media{/:id}", receive, async (req, res) => {
  const result = await edit(() => saveMedia(db, req));
  await audit("Saved media", result._id);
  res.json(result);
});
app.post("/api/admin/records/:type{/:id}", async (req, res) => {
  const { type, id } = req.params,
    b = req.body;
  await edit(async () => {
    if (type === "reviews") {
      await exclusive(async () => {
        if (!["pending", "approved", "rejected", "archived"].includes(b.status))
          fail("Invalid review status.");
        const r = await col(type).updateOne(
          { _id: id, deleted: { $ne: true } },
          {
            $set: {
              status: b.status,
              admin_reply: string(b.admin_reply || "", 3000),
              featured: b.featured === true,
              dirty: true,
              updated_at: now(),
            },
          },
        );
        if (!r.matchedCount) fail("Review not found.", 404);
      });
    } else if (type === "enquiries") {
      if (!id || typeof b.read !== "boolean") fail("Choose an enquiry.");
      await col(type).updateOne({ _id: id }, { $set: { read: b.read } });
    } else {
      if (!forms[type]) fail("Read-only collection.", 405);
      if (!id && singletons.includes(type)) fail("Edit the existing settings.");
      const value = clean(type, b);
      for (const { name, kind } of fields(type).filter((f) =>
        ["asset", "assets"].includes(f.kind),
      )) {
        for (const url of [].concat(value[name] || []))
          if (
            url.startsWith("/media/") &&
            !(await col("media").findOne({ _id: url.slice(7) }))
          )
            fail("Referenced media does not exist.");
      }
      if (
        type === "settings" &&
        value.notifications &&
        (!env.SMTP_HOST || !value.notificationEmail)
      )
        fail("Configure SMTP and a recipient before enabling email.");
      if (req.query.mode === "draft" && id) {
        const result = await col(type).updateOne(
          { _id: id },
          { $set: { draft: value } },
        );
        if (!result.matchedCount) fail("Record not found.", 404);
        await audit("Saved draft " + type, id);
        return;
      }
      if (id) {
        const old = await col(type).findOneAndUpdate(
          { _id: id },
          { $set: { ...value, updatedAt: new Date() }, $unset: { draft: "" } },
        );
        if (!old) fail("Record not found.", 404);
        if (type === "capabilities" && old.title !== value.title)
          await col("skills").updateMany(
            { category: old.title },
            { $set: { category: value.title } },
          );
      } else
        await col(type).insertOne({
          _id: randomUUID(),
          visible: true,
          order: 0,
          ...value,
          ...(req.query.mode==="draft"?{visible:false,draft:value}:{}),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
    }
    await audit("Saved " + type, id || "");
  });
  res.json({ ok: true });
});
app.delete("/api/admin/records/:type/:id", async (req, res) => {
  const { type, id } = req.params;
  await edit(async () => {
    if (singletons.includes(type) || type === "audit_logs")
      fail("This record cannot be deleted.", 405);
    if (type === "media") await removeMedia(db, id);
    else if (type === "reviews")
      await exclusive(() =>
        col(type).updateOne(
          { _id: id },
          {
            $set: {
              deleted: true,
              status: "archived",
              dirty: true,
              updated_at: now(),
            },
          },
        ),
      );
    else {
      if (type === "capabilities") {
        const r = await col(type).findOne({ _id: id });
        if (r && (await col("skills").findOne({ category: r.title })))
          fail("Move the category’s skills before deleting it.", 409);
      }
      await col(type).deleteOne({ _id: id });
    }
    await audit("Deleted " + type, id);
  });
  res.json({ ok: true });
});
app.get("/api/{*path}", (req, res) =>
  res.status(404).json({ error: "Endpoint not found." }),
);
const escape = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
app.get("/robots.txt", (req, res) =>
  res
    .type("text")
    .send(
      "User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: " +
        base.origin +
        "/sitemap.xml",
    ),
);
app.get("/sitemap.xml", async (req, res) => {
  const paths = [
    "/",
    "/projects",
    "/privacy",
    ...(await col("projects").find(visible).toArray()).map(
      (p) => "/projects/" + p.slug,
    ),
  ];
  res
    .type("xml")
    .send(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        paths
          .map((p) => "<url><loc>" + escape(base.origin + p) + "</loc></url>")
          .join("") +
        "</urlset>",
    );
});
const template = await fs.readFile("dist/index.html", "utf8");
app.get("/{*path}", async (req, res) => {
  if(req.path==="/"){
    const resume=await col("resume").findOne(visible,{projection:{file:1}});
    if(resume?.file && /^https?:\/\//i.test(resume.file)){
      const origin=new URL(resume.file).origin;
      res.set("Content-Security-Policy",res.get("Content-Security-Policy")+"; connect-src 'self' "+origin);
    }
  }
  const seo =
      (await col("seo").findOne({ path: req.path, ...visible })) ||
      (await col("seo").findOne({ path: "/", ...visible })) ||
      {},
    brand = await col("branding").findOne({}),
    appearance = await col("appearance").findOne({});
  const project = req.path.startsWith("/projects/")
    ? await col("projects").findOne({ slug: req.path.slice(10), ...visible })
    : null;
  const title = project
      ? project.title + " | " + (brand?.title || "Portfolio")
      : seo.title || "Portfolio",
    desc = project?.summary || seo.description || "",
    img =
      project?.thumbnail ||
      brand?.sharingImage ||
      (seo.path === req.path && seo.image !== "/original/developer-photo.jpg"
        ? seo.image
        : "") ||
      logoFor(brand) ||
      seo.image;
  const known =
    [
      "/",
      "/admin",
      "/admin/login",
      "/projects",
      "/write-review",
      "/privacy",
      "/terms",
    ].includes(req.path) || project;
  res
    .status(known ? 200 : 404)
    .type("html")
    .send(
      template.replace(
        "<!--metadata-->",
        '<script type="application/json" id="studio-bootstrap">' +
          brandBootstrap(
            Object.fromEntries(
              Object.entries(brand || {}).filter(([k]) => k !== "draft"),
            ),
            await col("loading").findOne({}, { projection: { draft: 0 } }),
          ) +
          "</script><title>" +
          escape(title) +
          '</title><meta name="description" content="' +
          escape(desc) +
          '"><meta property="og:title" content="' +
          escape(title) +
          '"><meta property="og:description" content="' +
          escape(desc) +
          '"><meta property="og:type" content="website"><link rel="canonical" href="' +
          escape(base.origin + req.path) +
          '"><link rel="icon" href="' +
          escape(
            logoFor(brand, "favicon") || appearance?.favicon || "/Harshit.ico",
          ) +
          '">' +
          (img
            ? '<meta property="og:image" content="' +
              escape(new URL(img, base).href) +
              '">'
            : ""),
      ),
    );
});
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.code === 11000 ? 409 : err.status || 500;
  if (status >= 500)
    audit("Application error", req.method + " " + req.path.slice(0, 120)).catch(
      () => {},
    );
  res.status(status).json({
    error:
      err.code === 11000
        ? "This record already exists."
        : status === 500
          ? "The request could not be completed."
          : err.message,
  });
});
const timer = setInterval(async () => {
  try {
    const cfg = await settings(db);
    if (
      cfg.enabled &&
      cfg.key &&
      (!cfg.nextSync || new Date(cfg.nextSync) <= new Date())
    )
      await synchronize(db);
  } catch {}
}, 30000);
const server = app.listen(
  Number(env.PORT || 80),
  env.BIND_HOST || "0.0.0.0",
  () => console.log("Portfolio listening on port", env.PORT || 80),
);
function stop() {
  clearInterval(timer);
  server.close(async () => {
    await client.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 12000).unref();
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
