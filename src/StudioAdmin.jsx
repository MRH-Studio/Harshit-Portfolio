import { CmsEditor } from "./CmsEditor";
import { Library, dateIST } from "./CmsLibrary";
import React, { useState, useEffect } from "react";
import {
  LayoutDashboard,
  UserRound,
  Building2,
  Blocks,
  Braces,
  FolderCode,
  BriefcaseBusiness,
  Award,
  MessageSquare,
  Sheet,
  Inbox,
  FileText,
  Images,
  Menu,
  Palette,
  Search,
  Settings,
  ShieldCheck,
  Activity,
  ExternalLink,
  LogOut,
  Clock3,
  ArrowUpRight,
} from "lucide-react";
import { Mark, api, Field, Form } from "./Studio";
import { forms, fields, singletons } from "../backend/model";
const labels = {
  dashboard: "Dashboard",
  profile: "Profile",
  branding: "MRH Studio branding",
  capabilities: "Capability categories",
  skills: "Individual skills",
  projects: "Projects",
  services: "Services",
  certificates: "Certificates & achievements",
  reviews: "Review moderation",
  integration: "Google Sheets",
  enquiries: "Contact enquiries",
  resume: "Résumé",
  media: "Media library",
  navigation: "Navigation & sections",
  appearance: "Appearance",
  loading: "Loading screen",
  seo: "SEO & metadata",
  settings: "General settings",
  security: "Administrator security",
  audit_logs: "Activity logs",
};
const icons = {
  dashboard: LayoutDashboard,
  profile: UserRound,
  branding: Building2,
  capabilities: Blocks,
  skills: Braces,
  projects: FolderCode,
  services: BriefcaseBusiness,
  certificates: Award,
  reviews: MessageSquare,
  integration: Sheet,
  enquiries: Inbox,
  resume: FileText,
  media: Images,
  navigation: Menu,
  appearance: Palette,
  seo: Search,
  settings: Settings,
  security: ShieldCheck,
  audit_logs: Activity,
};
function NavIcon({ type }) {
  const Glyph = icons[type] || Activity;
  return <Glyph size={17} aria-hidden="true" />;
}
function Check({ name, value, caption }) {
  return (
    <label>
      <input type="checkbox" name={name} defaultChecked={value} />
      {caption || name}
    </label>
  );
}
function Integration({ d, refresh }) {
  return (
    <>
      <p>
        {d.lastError || "No synchronization errors recorded."} · {d.pending}{" "}
        pending · Last success {d.lastSuccess || "—"}
      </p>
      <Form
        label="Run selected action"
        submit={async (v) => {
          if (
            v.action === "activate" &&
            !confirm(
              "Activate this spreadsheet and switch the displayed review collection?",
            )
          )
            return "Cancelled";
          await api("admin/integration/" + v.action, { ...v, confirm: true });
          refresh();
          return "Operation completed.";
        }}
      >
        <Field name="url" caption="Google spreadsheet URL" value={d.url} />
        <Field name="tab" caption="Review tab name" value={d.tab} />
        <label>
          Action
          <select name="action">
            {["test", "schema", "activate", "sync"].map((x) => (
              <option key={x} value={x}>
                {{
                  test: "Test connection",
                  schema: "Validate schema",
                  activate: "Activate spreadsheet",
                  sync: "Sync now",
                }[x] || x}
              </option>
            ))}
          </select>
        </label>
      </Form>
      <Form
        submit={async (v) => {
          await api("admin/integration/preferences", {
            ...v,
            enabled: !!v.enabled,
            submission: !!v.submission,
          });
          refresh();
        }}
      >
        <Field
          name="interval"
          caption="Synchronization interval (minutes)"
          type="number"
          value={d.interval}
        />
        <Field
          name="defaultMessage"
          caption="Default review message"
          type="textarea"
          value={d.defaultMessage}
        />
        <Check
          name="enabled"
          caption="Automatic synchronization"
          value={d.enabled}
        />
        <Check
          name="submission"
          caption="Accept website reviews"
          value={d.submission}
        />
      </Form>
    </>
  );
}
export default function Admin({ brand }) {
  const [collapsed, collapse] = useState(false);
  const [liveBrand, Brand] = useState(null);
  const identity = liveBrand || brand;
  const [drawer, Drawer] = useState(false);
  const [type, T] = useState("dashboard"),
    [ok, A] = useState(false),
    [d, D] = useState(null),
    [rec, R] = useState(null),
    [q, Q] = useState(""),
    [filter, F] = useState(""),
    [rating, Rating] = useState(""),
    [page, P] = useState(1),
    [rev, V] = useState(0),
    [err, E] = useState("");
  const login = location.pathname === "/admin/login",
    refresh = () => V((x) => x + 1);
  useEffect(() => {
    if (!login)
      api("admin/session")
        .then((v) => {
          sessionStorage.csrf = v.csrf;
          A(true);
        })
        .catch(() => location.replace("/admin/login"));
  }, []);
  useEffect(() => {
    let active = true;
    if (!ok) return;
    api(
      "admin/" +
        (type === "security"
          ? "account"
          : ["dashboard", "integration"].includes(type)
            ? type
            : "records/" +
              type +
              "?" +
              new URLSearchParams({ q, filter, page, rating })),
    )
      .then((v) => active && D(v))
      .catch((e) => active && E(e.message));
    return () => {
      active = false;
    };
  }, [ok, type, q, filter, page, rating, rev]);
  if (login)
    return (
      <main className="login">
        <Mark b={identity} slot="loginLogo" />
        <div className="loginShield">
          <ShieldCheck />
        </div>
        <h1>Administrator sign in</h1>
        <Form
          label="Sign in"
          submit={async (v) => {
            const d = await api("login", v);
            sessionStorage.csrf = d.csrf;
            location.replace("/admin");
          }}
        >
          <Field name="email" type="email" required />
          <Field name="password" type="password" required />
        </Form>
      </main>
    );
  if (!ok) return <main>Checking session…</main>;
  function go(t) {
    Drawer(false);
    if (t !== type) D(null);
    T(t);
    R(null);
    Q("");
    F("");
    Rating("");
    P(1);
    E("");
  }
  async function save(body) {
    await api("admin/records/" + type + (rec?._id ? "/" + rec._id : ""), body);
    R(null);
    refresh();
  }
  const options =
    type === "reviews"
      ? ["pending", "approved", "rejected", "archived"]
      : type === "enquiries"
        ? ["read", "unread"]
        : forms[type]
          ? ["published", "draft"]
          : [];
  return (
    <main
      className={
        "console cmsConsole " +
        (collapsed ? "collapsed " : "") +
        (drawer ? "drawerOpen" : "")
      }
    >
      {drawer && (
        <button
          className="drawerBackdrop"
          aria-label="Close menu"
          onClick={() => Drawer(false)}
        />
      )}
      <button className="drawerToggle" onClick={() => Drawer(true)}>
        Administration menu
      </button>
      <aside className={drawer ? "expanded" : ""}>
        <a href="/" className="adminBrand">
          <Mark b={identity} slot="sidebarLogo" />
        </a>
        <button
          className="collapseToggle"
          aria-label="Collapse sidebar"
          onClick={() => collapse(!collapsed)}
        >
          {collapsed ? "»" : "« Collapse"}
        </button>
        <button className="drawerClose" onClick={() => Drawer(false)}>
          Close menu
        </button>
        {Object.entries({
          Workspace: ["dashboard", "enquiries", "reviews"],
          Website: [
            "profile",
            "branding",
            "navigation",
            "appearance",
            "loading",
            "settings",
            "seo",
          ],
          Collections: [
            "capabilities",
            "skills",
            "projects",
            "services",
            "certificates",
            "resume",
            "media",
          ],
          Administration: ["integration", "security", "audit_logs"],
        }).map(([group, keys]) => (
          <div key={group} className="navGroup">
            <h2>{group}</h2>
            {keys.map((k) => (
              <button
                key={k}
                aria-label={labels[k]}
                title={labels[k]}
                aria-current={type === k ? "page" : undefined}
                onClick={() => go(k)}
              >
                <NavIcon type={k} />
                <span>{labels[k]}</span>
              </button>
            ))}
          </div>
        ))}
      </aside>
      <section>
        <div className="adminBar">
          <span>
            <ShieldCheck size={16} />
            Administration
          </span>
          <a href="/">View portfolio ↗</a>
          <button
            onClick={async () => {
              await api("admin/logout", {});
              location.replace("/admin/login");
            }}
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
        <h1>{labels[type]}</h1>
        {err && <p role="alert">{err}</p>}
        {type === "security" ? (
          <>
            {" "}
            {d && (
              <Form
                label="Update account"
                submit={async (v) => {
                  await api("admin/account", v);
                  refresh();
                  return "Account updated. Other sessions revoked.";
                }}
              >
                <h2>Administrator account</h2>
                <p>{d.sessions} active sessions</p>
                <Field name="email" type="email" value={d.email} required />
                <Field name="current" type="password" required />
              </Form>
            )}
            <Form
              label="Change password"
              submit={async (v) => {
                await api("admin/password", v);
                location.replace("/admin/login");
              }}
            >
              <Field name="current" type="password" required />
              <Field name="password" type="password" required />
            </Form>
          </>
        ) : type === "dashboard" && d ? (
          <>
            <div className="metricGrid">
              {Object.entries({
                ...d.metrics,
                "Average approved rating": d.rating ?? "—",
                Website: d.health,
              }).map(([k, v]) => (
                <article key={k}>
                  <NavIcon
                    type={
                      Object.keys(labels).find((n) =>
                        k.toLowerCase().includes(n),
                      ) || "dashboard"
                    }
                  />
                  <small>{k}</small>
                  <h2>{v}</h2>
                </article>
              ))}
            </div>
            <div className="dashboardLower">
              <article className="activityPanel">
                <h2>Recent activity</h2>
                {d.activity.map((x) => (
                  <div key={x._id}>
                    <Clock3 size={16} />
                    <strong>{x.action}</strong>
                    <time>{dateIST(x.at)}</time>
                  </div>
                ))}
              </article>
              <article className="quickPanel">
                <h2>Quick actions</h2>
                {["projects", "enquiries", "reviews", "integration"].map(
                  (k) => (
                    <button key={k} onClick={() => go(k)}>
                      <NavIcon type={k} />
                      {labels[k]}
                      <ArrowUpRight size={15} />
                    </button>
                  ),
                )}
                <small>Google Sheets</small>
                <p>{d.sync}</p>
              </article>
            </div>
          </>
        ) : type === "integration" && d ? (
          <Integration d={d} refresh={refresh} />
        ) : forms[type] &&
          (rec || (singletons.includes(type) && d?.items?.[0])) ? (
          <CmsEditor
            key={type + ":" + (rec?._id || "singleton")}
            type={type}
            record={rec || d.items[0]}
            brand={identity}
            onClose={singletons.includes(type) ? null : () => R(null)}
            onPublish={() => {
              if (type === "branding")
                api("site").then((x) => Brand(x.branding[0]));
              R(null);
              refresh();
            }}
          />
        ) : rec ? (
          <>
            <button onClick={() => R(null)}>← Back</button>
            {type === "media" ? (
              <Form
                label="Upload file"
                submit={async (v, f) => {
                  await api(
                    "admin/media" + (rec._id ? "/" + rec._id : ""),
                    new FormData(f),
                  );
                  R(null);
                  refresh();
                }}
              >
                <Field name="file" type="file" required />
                <label>
                  Storage folder
                  <select name="folder">
                    {[
                      "media",
                      "branding/logos",
                      "branding/favicons",
                      "profile",
                      "projects/thumbnails",
                      "projects/screenshots",
                      "certificates",
                      "resumes",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              </Form>
            ) : type === "reviews" ? (
              <>
                <blockquote>{rec.review_text}</blockquote>
                <p>
                  {rec.rating} ★ · {rec.source} ·{" "}
                  {rec.dirty ? "Pending sync" : "Synchronized"}
                </p>
                <Form submit={(v) => save({ ...v, featured: !!v.featured })}>
                  <label>
                    Status
                    <select name="status" defaultValue={rec.status}>
                      {options.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <Field name="admin_reply" value={rec.admin_reply} />
                  <Check name="featured" value={rec.featured} />
                </Form>
              </>
            ) : (
              <>
                <dl>
                  {Object.entries(rec).map(([k, v]) => (
                    <React.Fragment key={k}>
                      <dt>{k}</dt>
                      <dd>{String(v)}</dd>
                    </React.Fragment>
                  ))}
                </dl>
                {type === "enquiries" && (
                  <Form
                    label={rec.read ? "Mark unread" : "Mark read"}
                    submit={() => save({ read: !rec.read })}
                  />
                )}
              </>
            )}
          </>
        ) : d?.items ? (
          <>
            <div className="actions">
              <input
                aria-label="Search records"
                placeholder="Search records"
                value={q}
                onChange={(e) => {
                  Q(e.target.value);
                  P(1);
                }}
              />
              {type === "reviews" && (
                <select
                  aria-label="Rating"
                  value={rating}
                  onChange={(e) => {
                    Rating(e.target.value);
                    P(1);
                  }}
                >
                  <option value="">All ratings</option>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
              )}
              {options.length > 0 && (
                <select
                  aria-label="Filter records"
                  value={filter}
                  onChange={(e) => {
                    F(e.target.value);
                    P(1);
                  }}
                >
                  <option value="">All records</option>
                  {options.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              )}
              {((forms[type] && !singletons.includes(type)) ||
                type === "media") && (
                <button onClick={() => R({})}>Add record</button>
              )}
            </div>
            <Library
              type={type}
              items={d.items}
              open={R}
              save={async (x, patch) => {
                try {
                  await api("admin/records/" + type + "/" + x._id, {
                    ...x,
                    ...patch,
                  });
                  refresh();
                } catch (e) {
                  E(e.message);
                }
              }}
              remove={async (x) => {
                if (
                  confirm(
                    "Permanently delete this " + (x.title || "record") + "?",
                  )
                )
                  try {
                    await api(
                      "admin/records/" + type + "/" + x._id,
                      null,
                      "DELETE",
                    );
                    refresh();
                  } catch (e) {
                    E(e.message);
                  }
              }}
            />
            {d.total > 20 && (
              <>
                {" "}
                <p>
                  {d.total} records · Page {page}
                </p>
                <button disabled={page === 1} onClick={() => P(page - 1)}>
                  Previous
                </button>{" "}
                <button
                  disabled={page * 20 >= d.total}
                  onClick={() => P(page + 1)}
                >
                  Next
                </button>
              </>
            )}
          </>
        ) : (
          <p>Loading…</p>
        )}
      </section>
    </main>
  );
}
