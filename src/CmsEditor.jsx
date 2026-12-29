import React, { useState, useRef, useEffect } from "react";
import { api } from "./Studio";
import { fields } from "../backend/model";
import { choices, logoFor } from "../backend/customization";
const names = {
  title: "Title",
  organizationGithub: "Organization GitHub URL",
  organizationOrder: "Organization display order (0 = first)",
  photo: "Profile photograph",
  logo: "Primary website logo",
  brandIcon: "Brand icon",
  navbarLogo: "Navigation logo",
  footerLogo: "Footer logo",
  sidebarLogo: "Admin sidebar logo",
  loginLogo: "Administrator login logo",
  loadingLogo: "Loading logo",
  heroLogo: "Hero branding card logo",
  sharingImage: "Social sharing image",
  maximum: "Maximum duration (ms)",
  speed: "Animation duration (ms)",
  portraitX: "Portrait horizontal position (%)",
  portraitY: "Portrait vertical position (%)",
  portraitScale: "Portrait scale (%)",
  link: "Navigation destination",
  file: "Document",
  order: "Display order",
  visible: "Published visibility",
  greeting: "Hero greeting",
};
export const label = (name) =>
  names[name] ||
  name.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const panels = {
  profile: {
    Identity: "title identity designation photo",
    Hero: "greeting introduction hireLabel hireLink projectsLabel projectsLink statistics portraitX portraitY portraitScale portraitGlow portraitMotion",
    Biography: "biography background education experience interests objective",
    Contact: "location email alternateEmail phone github linkedin instagram",
    "Organization GitHub":
      "organizationGithub organizationIcon organizationVisible organizationOrder",
  },
  branding: {
    "Studio identity":
      "title logo brandIcon introduction mission vision capabilities email enquiryLabel",
    "Location overrides":
      "navbarLogo footerLogo sidebarLogo loginLogo loadingLogo heroLogo favicon sharingImage",
  },
  loading: {
    "Loading screen": "enabled title subtitle",
    "Visual treatment":
      "background image animation color speed progress maximum",
  },
  projects: {
    Project:
      "title slug summary description category status featured completion",
    Gallery: "thumbnail screenshots",
    Details: "technologies features related github live demo",
  },
  certificates: {
    Credential: "title issuer credential issued expiry verification",
    Document: "file cover description featured downloadable",
  },
  services: {
    Service: "title slug icon summary description image",
    Deliverables: "features pricing enquiryLabel",
  },
  navigation: {
    Section: "title section heading description link",
    Presentation: "icon image accent layout order visible",
  },
  settings: {
    "Footer and legal":
      "title footerHeading footerConnect privacyLabel privacy termsLabel terms",
    "Contact and reviews":
      "nameLabel emailLabel phoneLabel subjectLabel serviceLabel budgetLabel messageLabel contactHeading contactButton contactConfirmation reviewHeading reviewButton reviewConfirmation emptyReviews emptyProjects unavailableText",
    Notifications: "notifications notificationEmail replies",
  },
  appearance: {
    "Visual identity": "title theme accent background font layout favicon",
  },
  resume: { "Downloadable résumé": "title file" },
  skills: { Skill: "title category icon description proficiency certificate" },
  seo: { "Page metadata": "title path description image" },
};
const initial = {
  portraitX: 50,
  portraitY: 36,
  portraitScale: 100,
  portraitGlow: "#16b8ff",
  accent: "#35caff",
  background: "#070f1d",
  color: "#35caff",
  maximum: 4000,
  speed: 1000,
};
export function LoadingScreen({ b = {}, config: c = {}, preview = false }) {
  const [expired, expire] = useState(false);
  useEffect(() => {
    if (!preview) {
      const timer = setTimeout(() => expire(true), c.maximum || 4000);
      return () => clearTimeout(timer);
    }
  }, [c.maximum, preview]);
  if (expired || c.enabled === false) return null;
  const src = logoFor(b, "loadingLogo");
  return (
    <div
      role="status"
      className={"studioLoader " + (preview ? "loaderSample" : "")}
      style={{
        backgroundColor: c.background || "#070f1d",
        backgroundImage: c.image
          ? "url(" + JSON.stringify(c.image) + ")"
          : undefined,
        "--loaderColor": c.color || "#35caff",
        "--speed": (c.speed || 1000) + "ms",
      }}
    >
      <div className={"loaderVisual motion" + (c.animation || "Pulse")}>
        {src && <img src={src} alt="" />}
      </div>
      <strong>{c.title || b.title}</strong>
      {c.subtitle && <span>{c.subtitle}</span>}
      {c.progress !== false && <progress aria-label="Loading website" />}
    </div>
  );
}
function MediaInput({ name, value, change, type, ecosystem = false }) {
  const [pending, set] = useState(null),
    [zoom, Z] = useState(100),
    [x, X] = useState(50),
    [y, Y] = useState(50),
    [msg, M] = useState("");
  const input = useRef(null),
    canvas = useRef(null);
  useEffect(
    () => () => {
      if (pending) URL.revokeObjectURL(pending.url);
    },
    [pending],
  );
  useEffect(() => {
    if (!pending) return;
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (!alive || !canvas.current) return;
      const c = canvas.current,
        ctx = c.getContext("2d"),
        scale =
          (Math.max(c.width / img.width, c.height / img.height) * zoom) / 100,
        w = img.width * scale,
        h = img.height * scale;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(
        img,
        ((c.width - w) * x) / 100,
        ((c.height - h) * y) / 100,
        w,
        h,
      );
    };
    img.src = pending.url;
    return () => {
      alive = false;
    };
  }, [pending, x, y, zoom]);
  async function upload(file) {
    M("Uploading…");
    try {
      const f = new FormData();
      f.set(
        "folder",
        ecosystem
          ? "ecosystem"
          : type === "profile"
            ? "profile"
            : type === "resume"
              ? "resumes"
              : type === "certificates"
                ? "certificates"
                : type === "branding"
                  ? "branding/logos"
                  : "media",
      );
      f.set("file", file);
      const r = await api("admin/media", f);
      change(r.url);
      set(null);
      M("Uploaded. Publish to apply.");
    } catch (e) {
      M(e.message);
    }
  }
  return (
    <div className="assetField">
      <strong>{ecosystem ? "Ecosystem animation" : label(name)}</strong>
      {value &&
        (name === "file" || name === "certificate" ? (
          <iframe title={label(name)} src={value} />
        ) : (
          <img src={value} alt={label(name)} />
        ))}
      <input
        aria-label={"Upload " + label(name)}
        ref={input}
        type="file"
        accept={
          ecosystem
            ? "image/svg+xml,image/png,image/jpeg,image/webp"
            : ["file", "certificate"].includes(name)
              ? "application/pdf,image/png,image/jpeg,image/webp"
              : "image/png,image/jpeg,image/webp"
        }
        onChange={(e) => {
          const file = e.target.files[0];
          if (!file) return;
          if (type === "profile" && name === "photo") {
            Z(100);
            X(50);
            Y(50);
            set({ url: URL.createObjectURL(file) });
          } else upload(file);
          e.target.value = "";
        }}
      />
      {pending && (
        <div className="crop">
          <canvas ref={canvas} width="720" height="840" />
          {[
            ["Crop zoom", zoom, Z, 200, 100],
            ["Crop horizontal", x, X, 100, 0],
            ["Crop vertical", y, Y, 100, 0],
          ].map(([t, v, fn, max, min]) => (
            <label key={t}>
              {t}
              <input
                type="range"
                min={min}
                max={max}
                value={v}
                onChange={(e) => fn(+e.target.value)}
              />
            </label>
          ))}
          <button
            type="button"
            onClick={() =>
              canvas.current.toBlob(
                (blob) =>
                  upload(
                    new File([blob], "portrait.png", { type: "image/png" }),
                  ),
                "image/png",
              )
            }
          >
            Apply crop
          </button>
        </div>
      )}
      <input
        aria-label={label(name) + " URL"}
        name={name}
        value={value || ""}
        onChange={(e) => change(e.target.value)}
        placeholder="Media URL"
      />
      {value && (
        <button type="button" className="quiet" onClick={() => change("")}>
          Clear
        </button>
      )}
      <output>{msg}</output>
    </div>
  );
}
export function CmsEditor({ type, record, brand, onPublish, onClose }) {
  const [data, D] = useState(() => ({ ...record, ...record.draft })),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    [device, V] = useState("Desktop"),
    [show, Show] = useState(false);
  const frame = useRef(null);
  const change = (n, v) => D((d) => ({ ...d, [n]: v }));
  const all = fields(type);
  const groups = { ...panels[type] };
  const used = new Set(Object.values(groups).join(" ").split(" "));
  const rest = all.filter((f) => !used.has(f.name)).map((f) => f.name);
  if (rest.length)
    groups[Object.keys(groups).length ? "Publication" : "Content"] =
      rest.join(" ");
  function field(name) {
    const k = all.find((f) => f.name === name)?.kind;
    if (!k) return null;
    const v =
      data[name] ?? (["visible", "portraitMotion"].includes(name) ? true : "");
    if (k === "assets")
      return (
        <div className="galleryField" key={name}>
          <strong>{label(name)}</strong>
          {(v || []).map((url, i) => (
            <div key={i}>
              <img src={url} alt={"Screenshot " + (i + 1)} />
              <button
                type="button"
                className="quiet"
                onClick={() =>
                  change(
                    name,
                    v.filter((_, idx) => idx !== i),
                  )
                }
              >
                Remove
              </button>
            </div>
          ))}
          <MediaInput
            name="screenshot"
            type="projects"
            value=""
            change={(url) => {
              if (url) change(name, [...(v || []), url]);
            }}
          />
        </div>
      );
    if (k === "asset")
      return (
        <MediaInput
          key={name}
          name={name}
          value={v}
          type={type}
          ecosystem={data.section === "mrh-ecosystem" && name === "image"}
          change={(v) => change(name, v)}
        />
      );
    return (
      <label key={name}>
        {label(name)}
        {k === "bool" ? (
          <input
            name={name}
            type="checkbox"
            checked={!!v}
            onChange={(e) => change(name, e.target.checked)}
          />
        ) : choices[k] ? (
          <select
            name={name}
            value={v}
            onChange={(e) => change(name, e.target.value)}
          >
            <option value="">Default</option>
            {choices[k].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : ["assets", "list", "long"].includes(k) ? (
          <textarea
            name={name}
            value={Array.isArray(v) ? v.join("\n") : v}
            onChange={(e) =>
              change(
                name,
                k === "long" ? e.target.value : e.target.value.split("\n"),
              )
            }
          />
        ) : (
          <input
            name={name}
            required={name === "title" || name === "slug"}
            type={
              ["email", "url", "date", "number", "color"].includes(k)
                ? k
                : "text"
            }
            value={k === "color" && !v ? initial[name] || "#35caff" : v}
            placeholder={String(initial[name] ?? "")}
            onChange={(e) =>
              change(
                name,
                k === "number" && e.target.value !== ""
                  ? Number(e.target.value)
                  : e.target.value,
              )
            }
          />
        )}
      </label>
    );
  }
  async function submit(e) {
    e.preventDefault();
    const draft = e.nativeEvent.submitter?.value === "draft";
    M("");
    B(true);
    try {
      const value = { visible: true, ...data };
      delete value.draft;
      await api(
        "admin/records/" +
          type +
          (record._id ? "/" + record._id : "") +
          (draft ? "?mode=draft" : ""),
        value,
      );
      M(draft ? "Draft saved." : "Published.");
      if (!draft || !record._id) onPublish();
    } catch (e) {
      M(e.message);
    } finally {
      B(false);
    }
  }
  const section =
    type === "navigation"
      ? data.section
      : {
          profile: "home",
          branding: "studio",
          skills: "capabilities",
          resume: "home",
          settings: "contact",
        }[type] || type;
  function send() {
    frame.current?.contentWindow?.postMessage(
      {
        cmsPreview: true,
        type,
        data: { ...data, _id: record._id || "preview" },
      },
      location.origin,
    );
  }
  useEffect(() => {
    send();
  }, [data, device, show]);
  return (
    <div className="editorWorkspace">
      <form className="structuredForm" onSubmit={submit}>
        {Object.entries(groups).map(([name, keys]) => (
          <fieldset key={name}>
            <legend>{name}</legend>
            <div className="fieldGrid">{keys.split(" ").map(field)}</div>
          </fieldset>
        ))}
        <div className="editorTools">
          <button disabled={busy} value="publish">
            Publish changes
          </button>
          {
            <button disabled={busy} className="quiet" value="draft">
              Save draft
            </button>
          }
          <button type="button" className="quiet" onClick={() => Show(!show)}>
            {show ? "Close preview" : "Preview"}
          </button>
          {onClose && (
            <button type="button" className="quiet" onClick={onClose}>
              Back to list
            </button>
          )}
        </div>
        <output>{msg}</output>
      </form>
      {type === "loading" && <LoadingScreen config={data} b={brand} preview />}
      {show && (
        <div className="sitePreview">
          <label>
            Preview size
            <select value={device} onChange={(e) => V(e.target.value)}>
              {["Desktop", "Tablet", "Mobile"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <iframe
            title="Website draft preview"
            ref={frame}
            onLoad={send}
            style={{
              width: { Desktop: 1280, Tablet: 768, Mobile: 390 }[device],
            }}
            src={
              (type === "projects" && data.slug
                ? "/projects/" + encodeURIComponent(data.slug)
                : "/") +
              "?cmsPreview=1#" +
              section
            }
          />
        </div>
      )}
    </div>
  );
}
