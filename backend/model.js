import { additions, choices } from "./customization.js";
// Field definitions drive the editor and the server's input allowlist.
export const forms = {
  profile:
    "title designation identity introduction:long biography:long background:long education:long experience:long interests:long objective:long location email:email alternateEmail:email phone github:url linkedin:url photo:asset statistics:list",
  branding:
    "title logo:asset introduction:long mission:long vision:long capabilities:list email:email enquiryLabel",
  capabilities: "title icon description:long featured:bool",
  skills:
    "title category description:long icon proficiency:number certificate:asset",
  projects:
    "title slug summary:long description:long thumbnail:asset screenshots:assets category technologies:list github:url live:url demo:url features:list status featured:bool completion:date related:list",
  services:
    "title slug icon summary:long description:long image:asset features:list pricing enquiryLabel",
  certificates:
    "title issuer file:asset cover:asset issued:date expiry:date credential verification:url description:long featured:bool downloadable:bool",
  navigation: "title section",
  resume: "title file:asset",
  appearance: "title theme:theme favicon:asset",
  seo: "title description:long image:asset path",
  settings:
    "title privacy:long terms:long notifications:bool notificationEmail:email replies:bool",
};
for (const [k, v] of Object.entries(additions))
  forms[k] = [forms[k], v].filter(Boolean).join(" ");
export const singletons = [
  "loading",
  "profile",
  "branding",
  "appearance",
  "settings",
  "resume",
];
export const sections = [
  "home",
  "about",
  "studio",
  "capabilities",
  "projects",
  "services",
  "certificates",
  "reviews",
  "contact",
  "mrh-ecosystem",
];
export function fields(type) {
  return (forms[type] + " order:number visible:bool").split(" ").map((pair) => {
    const [name, kind = "text"] = pair.split(":");
    return { name, kind };
  });
}
export const headers =
  "review_id,created_at,updated_at,reviewer_name,reviewer_email,designation,company,project_slug,service_slug,rating,review_text,avatar_url,status,featured,consent_to_publish,source,admin_reply".split(
    ",",
  );
export const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}
export function string(value, max = 3000) {
  if (typeof value !== "string" || value.length > max)
    fail("Invalid text or length.");
  return value.trim();
}
export function validURL(v) {
  try {
    const u = new URL(v);
    return (
      ["http:", "https:"].includes(u.protocol) && !u.username && !u.password
    );
  } catch {
    return false;
  }
}
export function asset(v) {
  return (
    validURL(v) ||
    (/^\/(?:media\/[a-f0-9-]{36}|original\/[\w./-]+|Resume\.pdf|Harshit\.ico)$/.test(
      v,
    ) &&
      !v.includes(".."))
  );
}
export function clean(type, data) {
  const out = {};
  for (const { name, kind } of fields(type)) {
    let v = data[name];
    if (v === undefined) continue;
    if (kind === "bool") {
      if (typeof v !== "boolean") fail("Invalid " + name);
    } else if (kind === "number") {
      if (v === "" || v === null) continue;
      v = Number(v);
      if (
        !Number.isSafeInteger(v) ||
        Math.abs(v) > 100000 ||
        (name === "proficiency" && (v < 0 || v > 100))
      )
        fail("Invalid " + name);
    } else if (["list", "assets"].includes(kind)) {
      if (!Array.isArray(v) || v.length > 100) fail("Invalid " + name);
      v = v.map((x) => string(x, 2000)).filter(Boolean);
      if (kind === "assets" && v.some((x) => !asset(x)))
        fail("Invalid media URL.");
    } else {
      v = string(v, kind === "long" ? 16000 : 2000);
      if (
        v &&
        ((kind === "url" && !validURL(v)) ||
          (kind === "asset" && !asset(v)) ||
          (kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) ||
          (kind === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(v)))
      )
        fail("Invalid " + name);
    }
    if (
      v &&
      kind === "link" &&
      !validURL(v) &&
      !/^(?:#[a-z0-9-]+|\/(?!\/)[a-z0-9/#?=&_-]*)$/i.test(v)
    )
      fail("Invalid destination.");
    if (v && kind === "color" && !/^#[0-9a-f]{6}$/i.test(v))
      fail("Choose a six-digit colour.");
    if (v && choices[kind] && !choices[kind].includes(v))
      fail("Invalid " + name);
    const bounds = {
      maximum: [100, 15000],
      speed: [200, 5000],
      portraitX: [0, 100],
      portraitY: [0, 100],
      portraitScale: [50, 180],
    };
    if (bounds[name] && (v < bounds[name][0] || v > bounds[name][1]))
      fail("Out of range: " + name);
    out[name] = v;
  }
  if (!out.title) fail("A title is required.");
  if (
    ["projects", "services"].includes(type) &&
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(out.slug || "")
  )
    fail("Use a lowercase slug with hyphens.");
  if (type === "navigation" && !sections.includes(out.section))
    fail("Unknown section.");
  if (type === "appearance" && !["dark", "light"].includes(out.theme))
    fail("Choose dark or light.");
  if (type === "seo" && !/^\/(?:[a-z0-9/-]*)$/.test(out.path || ""))
    fail("Invalid page path.");
  return out;
}
