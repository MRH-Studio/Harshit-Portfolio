import PublicLink from "./PublicLink";
import ResumePreview from "./ResumePreview";
import {
  Portrait,
  WorkCard,
  WorkDetails,
  Credentials,
  ServiceDirectory,
  ContactInfo,
  StudioFooter,
} from "./PortfolioShowcase";
import { LoadingScreen } from "./CmsEditor";
import { logoFor } from "../backend/customization";
import React, { useEffect, useState } from "react";
import {
  Github,
  Mail,
  UserRound,
  MapPin,
  Award,
  Rocket,
  FolderCode,
  BookOpen,
  GraduationCap,
  Building2,
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  Download,
  Linkedin,
  Instagram,
  Network,
  Layers,
  Menu,
  SunMoon,
  Code2,
  Database,
  Workflow,
  Cloud,
  BrainCircuit,
  Link,
  Blocks,
  ChartColumn,
  Monitor,
  Braces,
  Wrench,
  FileText,
} from "lucide-react";
import Admin from "./StudioAdmin";
import "./studio.css";
import "./cms.css";
import "./portfolio.css";
export async function api(path, body, method) {
  const r = await fetch("/api/" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      ...(body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      "X-CSRF-Token": sessionStorage.csrf || "",
    },
    body:
      body == null || body instanceof FormData ? body : JSON.stringify(body),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Request failed");
  return d;
}
export function Form({ children, submit, label = "Save changes" }) {
  const [msg, M] = useState(""),
    [busy, B] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        B(true);
        M("");
        try {
          M((await submit(Object.fromEntries(new FormData(f)), f)) || "Saved.");
        } catch (e) {
          M(e.message);
        } finally {
          B(false);
        }
      }}
    >
      {children}
      <button disabled={busy}>{busy ? "Working…" : label}</button>
      <output role="status">{msg}</output>
    </form>
  );
}
export function Field({
  name,
  caption,
  type = "text",
  value,
  required = false,
}) {
  return (
    <label>
      {caption || name.replaceAll("_", " ")}
      {type === "textarea" ? (
        <textarea name={name} defaultValue={value} required={required} />
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={value}
          required={required}
        />
      )}
    </label>
  );
}
const here = location.pathname;
function Icon({ name }) {
  if (
    typeof name === "string" &&
    /^(https:\/\/|\/media\/|\/original\/)/.test(name)
  )
    return <img src={name} width="24" height="24" alt="" />;

  const Component =
    {
      Layers,
      Code2,
      Database,
      Workflow,
      Cloud,
      BrainCircuit,
      Link,
      Blocks,
      ChartColumn,
      Monitor,
      Braces,
      Wrench,
      FileText,
    }[name] || Layers;
  return <Component aria-hidden="true" />;
}

const boot = JSON.parse(
  document.getElementById("studio-bootstrap")?.textContent || "{}",
);
export function Mark({ b = {}, slot }) {
  const url = logoFor(b, slot);
  return (
    <strong className="brand">
      {url && <img src={url} alt="" />}
      {b.title}
    </strong>
  );
}
function Gallery({ items, full, heading, empty }) {
  const [q, Q] = useState(""),
    [cat, C] = useState(""),
    [page, P] = useState(1);
  const a = items.filter(
    (p) =>
      (full || p.featured) &&
      (!cat || cat === p.category) &&
      [p.title, p.summary, ...(p.technologies || [])]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <div className="row">
        <h2>{heading || (full ? "Projects" : "Featured projects")}</h2>
        {!full && <PublicLink href="/projects">All projects →</PublicLink>}
      </div>
      {full && (
        <div className="actions">
          <input
            aria-label="Search projects"
            placeholder="Search projects"
            onChange={(e) => {
              Q(e.target.value);
              P(1);
            }}
          />
          <select
            aria-label="Project category"
            onChange={(e) => {
              C(e.target.value);
              P(1);
            }}
          >
            <option value="">All categories</option>
            {[...new Set(items.map((p) => p.category))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      )}
      <div className="workGrid">
        {a.slice((page - 1) * 8, page * 8).map((p) => (
          <WorkCard key={p._id} project={p} />
        ))}
      </div>
      {!a.length && <p>{empty || "No projects found."}</p>}
      {a.length > 8 && (
        <div className="actions">
          <button disabled={page === 1} onClick={() => P(page - 1)}>
            Previous
          </button>
          <button disabled={page * 8 >= a.length} onClick={() => P(page + 1)}>
            Next
          </button>
        </div>
      )}
    </>
  );
}
export default function Studio() {
  const [s, S] = useState(null),
    [err, E] = useState(""),
    [menu, M] = useState(false),
    [expanded, expand] = useState(false),
    [resumeOpen, setResumeOpen] = useState(false);
  const live = React.useRef(null),
    pending = React.useRef(null);
  useEffect(() => {
    function apply(e) {
      if (
        !location.search.includes("cmsPreview=1") ||
        parent === window ||
        e.source !== parent ||
        e.origin !== location.origin ||
        !e.data.cmsPreview
      )
        return;
      pending.current = e.data;
      update();
    }
    function update() {
      const v = pending.current,
        base = live.current;
      if (!v || !base || !Array.isArray(base[v.type])) return;
      const a = base[v.type].filter((x) => x._id !== v.data._id);
      if (v.data.visible !== false) a.push(v.data);
      S({
        ...base,
        [v.type]: a.sort((a, b) => (a.order || 0) - (b.order || 0)),
      });
      requestAnimationFrame(() =>
        document.getElementById(location.hash.slice(1))?.scrollIntoView(),
      );
    }
    window.addEventListener("message", apply);
    api("site")
      .then((d) => {
        live.current = d;
        S(d);
        update();
        document.documentElement.dataset.theme =
          localStorage.theme || d.appearance[0]?.theme || "dark";
      })
      .catch((e) => E(e.message));
    return () => window.removeEventListener("message", apply);
  }, []);
  const look = s?.appearance?.[0];
  useEffect(() => {
    const el = document.documentElement;
    for (const [k, v] of [
      ["--accent", look?.accent],
      ["--bg", look?.background],
      [
        "font-family",
        {
          Humanist: "Trebuchet MS,sans-serif",
          Editorial: "Georgia,serif",
          Monospace: "monospace",
        }[look?.font],
      ],
    ]) {
      if (v) el.style.setProperty(k, v);
      else el.style.removeProperty(k);
    }
    el.dataset.layout = look?.layout || "Standard";
  }, [look]);
  if (here.startsWith("/admin"))
    return <Admin brand={s?.branding?.[0] || boot.branding || {}} />;
  if (!s)
    return err ? (
      <main role="alert">{err}</main>
    ) : (
      <LoadingScreen b={boot.branding} config={boot.loading} />
    );
  const p = s.profile[0] || {},
    b = s.branding[0] || {},
    cfg = s.settings[0] || {},
    project = s.projects.find((x) => here === "/projects/" + x.slug);
  const nav = (key) => s.navigation.find((n) => n.section === key) || {};
  const ecosystem = nav("mrh-ecosystem");
  const socialItems = [
    {
      label: "Email",
      url: p.email && "mailto:" + p.email,
      Glyph: Mail,
      order: 0,
    },
    {
      label: "Personal GitHub profile",
      url: p.github,
      Glyph: Github,
      order: 1,
    },
    { label: "LinkedIn", url: p.linkedin, Glyph: Linkedin, order: 2 },
    { label: "Instagram", url: p.instagram, Glyph: Instagram, order: 3 },
  ];
  if (p.organizationVisible !== false && p.organizationGithub) {
    socialItems.splice(0, 0, {
      label: "MRH Studio organization GitHub",
      url: p.organizationGithub,
      Glyph: { GitHub: Github, Network }[p.organizationIcon] || Building2,
      order: p.organizationOrder ?? 3,
    });
  }
  const social = (
    <div className="socials">
      {socialItems
        .filter((item) => item.url)
        .sort((a, b) => a.order - b.order)
        .map(({ label, url, Glyph }) => (
          <PublicLink key={label} href={url} aria-label={label} title={label}>
            <Glyph />
          </PublicLink>
        ))}
    </div>
  );
  const sections = {
    home: (
      <div className="hero">
        <div>
          <span className="pill">{p.identity}</span>
          <h1>
            {p.greeting || "Hi, I’m"} <em>{p.title}</em>
          </h1>
          <h3 className="designation">
            {p.designation?.split(/\s*\u00b7\s*/).map((part, i) => (
              <span key={i}>{part}</span>
            ))}
          </h3>
          <p>{p.introduction}</p>
          <div
            className="heroButtons"
            role="group"
            aria-label="Portfolio actions"
          >
            <PublicLink className="btn" href={p.hireLink || "#contact"}>
              {p.hireLabel || "Hire me →"}
            </PublicLink>
            <PublicLink
              className="outline"
              href={p.projectsLink || "/projects"}
            >
              {p.projectsLabel || "View projects"}
            </PublicLink>
            {s.resume[0]?.file && (
              <button
                type="button"
                aria-haspopup="dialog"
                className="outline resumeButton"
                onClick={() => setResumeOpen(true)}
              >
                <Download aria-hidden="true" size={16} />
                {/^(?:download r[ée]sum[ée])?$/i.test(s.resume[0].title ?? "")
                  ? "Download Resume"
                  : s.resume[0].title}
              </button>
            )}
          </div>
          <div
            className="heroSocial"
            role="group"
            aria-label="Contact and social links"
          >
            {social}
          </div>
          <div className="heroCounts">
            {[
              [FolderCode, s.projects.length, "Projects"],
              [
                Rocket,
                s.projects.filter((x) => x.live).length,
                "Linked deployments",
              ],
              [Award, s.certificates.length, "Certificates"],
            ].map(([Glyph, value, label]) => (
              <div key={label}>
                <Glyph />
                <span>
                  <b>{value}</b>
                  {label}
                </span>
              </div>
            ))}
          </div>
          {p.statistics?.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </div>
        <Portrait profile={p} brand={b} Mark={Mark} />
      </div>
    ),
    about: (
      <>
        <h2>
          {nav("about").heading || (
            <>
              About <em>me</em>
            </>
          )}
        </h2>
        <div className="aboutColumns">
          <div>
            <p>{p.biography}</p>
            {p.objective && <blockquote>{p.objective}</blockquote>}
            <details>
              <summary>Professional background</summary>
              {[p.background, p.education, p.experience, p.interests]
                .filter(Boolean)
                .map((x) => (
                  <p key={x}>{x}</p>
                ))}
            </details>
          </div>
          <dl>
            {[
              [UserRound, "Role", p.identity],
              [MapPin, "Location", p.location],
              [Mail, "Email", p.email],
              [Rocket, "Focus", b.capabilities?.join(", ")],
            ]
              .filter((x) => x[2])
              .map(([Glyph, name, value]) => (
                <div key={name}>
                  <Glyph />
                  <dt>{name}</dt>
                  <dd>
                    {name === "Email" ? (
                      <PublicLink href={"mailto:" + value}>{value}</PublicLink>
                    ) : (
                      value
                    )}
                    {name === "Role" && ecosystem.section && (
                      <>{ "\u00a0" }
                      <PublicLink
                        className="ecosystemLink"
                        href="#mrh-ecosystem"
                        title="Explore MRH Studio"
                        aria-label="Explore MRH Studio"
                      >
                        <ArrowDown aria-hidden="true" />
                      </PublicLink>
                      </>
                    )}
                  </dd>
                </div>
              ))}
          </dl>
        </div>
      </>
    ),
    studio: (
      <article className="brandCard">
        <Mark b={b} />
        <p>{b.introduction}</p>
        {[b.mission, b.vision].filter(Boolean).map((x) => (
          <p key={x}>{x}</p>
        ))}
        {b.email && (
          <PublicLink href={"mailto:" + b.email}>{b.email}</PublicLink>
        )}
        <PublicLink href="#contact">
          {b.enquiryLabel} <ArrowUpRight size={14} />
        </PublicLink>
      </article>
    ),
    "mrh-ecosystem": (
      <>
        <h2>{ecosystem.heading || "MRH Studio"}</h2>
        {ecosystem.image && (
          <img
            className="ecosystemDiagram"
            src={ecosystem.image}
            alt="MRH Studio engineering ecosystem"
          />
        )}
      </>
    ),
    capabilities: (
      <>
        <div className="row">
          <h2>{nav("capabilities").heading || "Technical capabilities"}</h2>
          {s.capabilities.some((x) => !x.featured) && (
            <button className="quiet" onClick={() => expand(!expanded)}>
              {expanded ? "Featured capabilities" : "All capabilities"}{" "}
              <ArrowRight size={14} />
            </button>
          )}
        </div>
        <div className="grid">
          {s.capabilities
            .filter(
              (x) =>
                expanded ||
                x.featured ||
                !s.capabilities.some((k) => k.featured),
            )
            .map((c) => (
              <article key={c._id}>
                <Icon name={c.icon} />
                <h3>{c.title}</h3>
                <p>
                  {c.description ||
                    s.skills
                      .filter((k) => k.category === c.title)
                      .slice(0, 3)
                      .map((k) => k.title)
                      .join(" · ")}
                </p>
                <details>
                  <summary>Skills</summary>
                  {s.skills
                    .filter((k) => k.category === c.title)
                    .map((k) => (
                      <p key={k._id}>
                        {k.title} {k.proficiency != null && k.proficiency + "%"}{" "}
                        {k.description}{" "}
                        {k.certificate && (
                          <PublicLink href={k.certificate}>
                            Credential
                          </PublicLink>
                        )}
                      </p>
                    ))}
                </details>
              </article>
            ))}
        </div>
      </>
    ),
    projects: (
      <Gallery
        items={s.projects}
        heading={nav("projects").heading}
        empty={cfg.emptyProjects}
      />
    ),
    services: (
      <>
        {s.navigation.some((n) => n.section === "contact") && (
          <div className="projectCTA">
            <Mark b={b} />
            <h3>Have a project in mind?</h3>
            <PublicLink className="btn" href="#contact">
              {b.enquiryLabel} <ArrowRight size={16} />
            </PublicLink>
          </div>
        )}
        <ServiceDirectory
          items={s.services}
          heading={nav("services").heading}
          Icon={Icon}
        />
      </>
    ),
    certificates: (
      <Credentials
        records={s.certificates}
        heading={nav("certificates").heading}
      />
    ),
    reviews: (
      <>
        <div className="row">
          <h2>{nav("reviews").heading || "Reviews"}</h2>
          {s.reviewForm.enabled && (
            <PublicLink href="/write-review">
              {cfg.reviewButton || "Write a review →"}
            </PublicLink>
          )}
        </div>
        {s.reviews.length ? (
          <>
            <p>
              {(
                s.reviews.reduce((a, r) => a + r.rating, 0) / s.reviews.length
              ).toFixed(1)}{" "}
              / 5 · {s.reviews.length} reviews
            </p>
            <div className="grid">
              {s.reviews.map((r, i) => (
                <article key={i}>
                  {r.avatar_url && <img width="48" src={r.avatar_url} alt="" />}
                  <small>{"★".repeat(r.rating)}</small>
                  <blockquote>{r.review_text}</blockquote>
                  <b>{r.reviewer_name}</b>
                  <p>
                    {[
                      r.designation,
                      r.company,
                      r.project_slug,
                      r.service_slug,
                      r.created_at.slice(0, 10),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {r.admin_reply && <p>Studio reply · {r.admin_reply}</p>}
                </article>
              ))}
            </div>
          </>
        ) : (
          <p>{cfg.emptyReviews || "No approved reviews yet."}</p>
        )}
      </>
    ),
    contact: (
      <>
        <h2>{nav("contact").heading || "Start a project"}</h2>
        <div className="enquiryPanel">
          <ContactInfo
            profile={p}
            heading={cfg.contactHeading}
            social={social}
          />
          <Form
            label={cfg.contactButton || "Send enquiry"}
            submit={async (v, f) => {
              const d = await api("enquiries", v);
              f.reset();
              return cfg.contactConfirmation || d.message;
            }}
          >
            {["name", "email", "phone", "subject", "budget"].map((n) => (
              <Field
                key={n}
                name={n}
                caption={cfg[n + "Label"]}
                type={n === "email" ? "email" : "text"}
                required={["name", "email", "subject"].includes(n)}
              />
            ))}
            <label>
              {cfg.serviceLabel || "Service"}
              <select
                name="service"
                required
                defaultValue={
                  new URLSearchParams(location.search).get("service") || ""
                }
              >
                <option value="">Select a service</option>
                {s.services.map((v) => (
                  <option key={v.slug} value={v.slug}>
                    {v.title}
                  </option>
                ))}
              </select>
            </label>
            <Field
              name="message"
              caption={cfg.messageLabel}
              type="textarea"
              required
            />
            <input hidden name="website" />
          </Form>
        </div>
      </>
    ),
  };
  function renderSection(n, Tag, studioCard) {
    return (
      <Tag
        id={n.section}
        key={n._id}
        className={studioCard ? "aboutStudioBand" : undefined}
        data-layout={n.layout}
        style={{
          "--accent": n.accent || undefined,
          backgroundImage:
            n.section !== "mrh-ecosystem" && n.image
              ? "url(" + JSON.stringify(n.image) + ")"
              : undefined,
        }}
      >
        {n.icon && <img width="28" src={n.icon} alt="" />}
        {n.description && <p>{n.description}</p>}
        {["home", "studio"].includes(n.section) && n.heading && (
          <h2>{n.heading}</h2>
        )}
        {studioCard ? (
          <>
            <div>{sections.about}</div>
            {renderSection(studioCard, "aside")}
          </>
        ) : (
          sections[n.section]
        )}
      </Tag>
    );
  }
  return (
    <>
      {resumeOpen && s.resume[0]?.file && (
        <ResumePreview
          key={s.resume[0].file}
          file={s.resume[0].file}
          onClose={() => setResumeOpen(false)}
        />
      )}
      <header className="portfolioHeader">
        <PublicLink href="/">
          <Mark b={b} slot="navbarLogo" />
        </PublicLink>
        <nav id="portfolio-navigation" className={menu ? "open" : ""}>
          {s.navigation.filter((n) => n.section !== "mrh-ecosystem").map((n) => (
            <PublicLink
              key={n._id}
              onClick={() => M(false)}
              href={n.link || "/#" + n.section}
            >
              {n.title}
            </PublicLink>
          ))}
        </nav>
        <button
          aria-label="Switch theme"
          onClick={() => {
            localStorage.theme =
              document.documentElement.dataset.theme === "light"
                ? "dark"
                : "light";
            document.documentElement.dataset.theme = localStorage.theme;
          }}
        >
          <SunMoon size={18} />
        </button>
        <PublicLink className="btn headerCTA" href="/#contact">
          {b.enquiryLabel || "Start a project"} <ArrowRight size={15} />
        </PublicLink>
        <button
          className="mobile"
          aria-label={menu ? "Close navigation" : "Open navigation"}
          aria-expanded={menu}
          aria-controls="portfolio-navigation"
          onClick={() => M(!menu)}
        >
          <Menu />
        </button>
      </header>
      <main className={here === "/" ? "homePage" : "innerPage"}>
        {here === "/" ? (
          s.navigation.map((n, i, rows) => {
            if (n.section === "studio" && rows[i - 1]?.section === "about")
              return null;
            const studioCard =
              n.section === "about" && rows[i + 1]?.section === "studio"
                ? rows[i + 1]
                : null;
            return renderSection(n, "section", studioCard);
          })
        ) : here === "/projects" ? (
          <Gallery
            items={s.projects}
            full
            heading={nav("projects").heading}
            empty={cfg.emptyProjects}
          />
        ) : project ? (
          <WorkDetails project={project} items={s.projects} />
        ) : here === "/write-review" && s.reviewForm.enabled ? (
          <section>
            <h1>{cfg.reviewHeading || "Write a review"}</h1>
            <Form
              label="Submit for moderation"
              submit={async (v, f) => {
                const d = await api("reviews", {
                  ...v,
                  rating: Number(v.rating),
                  confirm: !!v.confirm,
                  consent_to_publish: !!v.consent_to_publish,
                });
                f.reset();
                return cfg.reviewConfirmation || d.message;
              }}
            >
              {[
                "reviewer_name",
                "reviewer_email",
                "designation",
                "company",
              ].map((n) => (
                <Field
                  key={n}
                  name={n}
                  required={n === "reviewer_name"}
                  type={n === "reviewer_email" ? "email" : "text"}
                />
              ))}
              {["project", "service"].map((k) => (
                <label key={k}>
                  {k}
                  <select name={k + "_slug"}>
                    <option value="">Optional</option>
                    {s[k + "s"].map((x) => (
                      <option key={x.slug} value={x.slug}>
                        {x.title}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <fieldset>
                <legend>Your rating</legend>
                {[1, 2, 3, 4, 5].map((i) => (
                  <label className="choice" key={i}>
                    <input type="radio" name="rating" value={i} required />
                    {i} ★
                  </label>
                ))}
              </fieldset>
              <Field
                name="review_text"
                type="textarea"
                value={s.reviewForm.message}
                required
              />
              <label>
                <input type="checkbox" name="consent_to_publish" required /> I
                consent to public display.
              </label>
              <label>
                <input type="checkbox" name="confirm" required /> I confirm my
                rating and message.
              </label>
            </Form>
          </section>
        ) : ["/privacy", "/terms"].includes(here) ? (
          <section>
            <h1>{here === "/privacy" ? "Privacy policy" : "Terms"}</h1>
            <p>{cfg[here.slice(1)]}</p>
          </section>
        ) : (
          <h1>{cfg.unavailableText || "Page unavailable"}</h1>
        )}
      </main>
      <StudioFooter
        site={s}
        brand={b}
        profile={p}
        config={cfg}
        Mark={Mark}
        social={social}
      />
    </>
  );
}
