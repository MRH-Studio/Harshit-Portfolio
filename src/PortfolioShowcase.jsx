import PublicLink from "./PublicLink";
import React, { useId, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  FileBadge,
  FolderCode,
  Github,
  Images,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";

// The silhouette follows the supplied photograph in its native 863 × 1184 coordinate space.
const silhouette =
  "M0 850 Q7 811 26 800 Q62 776 121 755 Q214 722 273 674 L328 601 Q313 581 309 532 Q293 526 288 496 L284 432 Q284 414 291 412 Q273 345 291 300 Q300 278 325 260 Q313 232 344 207 Q368 190 389 186 Q415 170 453 170 Q480 166 504 176 Q544 174 572 202 Q605 230 621 267 Q643 311 640 359 L629 418 Q636 442 627 483 Q622 502 616 507 Q607 598 558 651 L561 674 Q632 703 725 731 Q766 742 779 793 Q790 824 794 889 L842 1184 H0 Z";
export function Portrait({ profile: p, brand, Mark }) {
  const id = useId().replaceAll(":", ""),
    ref = useRef(null),
    motion = p.portraitMotion !== false;
  function tilt(e) {
    if (
      !motion ||
      e.pointerType !== "mouse" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const box = e.currentTarget.getBoundingClientRect();
    ref.current.style.setProperty(
      "--yaw",
      ((e.clientX - box.left) / box.width - 0.5) * 10 + "deg",
    );
    ref.current.style.setProperty(
      "--pitch",
      (0.5 - (e.clientY - box.top) / box.height) * 6 + "deg",
    );
  }
  function reset() {
    ref.current.style.removeProperty("--yaw");
    ref.current.style.removeProperty("--pitch");
  }
  return (
    <figure
      className="portraitScene"
      data-motion={motion}
      ref={ref}
      onPointerMove={tilt}
      onPointerLeave={reset}
      style={{
        "--rim": p.portraitGlow || "#29c9ff",
        "--offset-x": ((p.portraitX ?? 50) - 50) * 0.48 + "%",
        "--offset-y": ((p.portraitY ?? 36) - 36) * 0.38 + "%",
        "--scale": (p.portraitScale || 100) / 100,
      }}
    >
      <div className="portraitStage">
        <div className="glassPlane" />
        <div className="portraitFrame personLayer">
          {p.photo === "/original/developer-photo.jpg" ? (
            <svg
              role="img"
              aria-label={p.title}
              viewBox="0 150 863 920"
              preserveAspectRatio="xMidYMax meet"
            >
              <defs>
                <clipPath id={id}>
                  <path d={silhouette} />
                </clipPath>
              </defs>
              <image
                href={p.photo}
                width="863"
                height="1184"
                clipPath={"url(#" + id + ")"}
              />
            </svg>
          ) : (
            p.photo && <img src={p.photo} alt={p.title} />
          )}
        </div>
      </div>
      <figcaption>
        <Mark b={brand} slot="heroLogo" />
        {brand.capabilities?.slice(0, 3).map((t) => (
          <span key={t}>{t}</span>
        ))}
      </figcaption>
    </figure>
  );
}
function ProjectImage({ project: p, priority = false }) {
  return p.thumbnail ? (
    <img
      src={p.thumbnail}
      alt={p.title + " preview"}
      loading={priority ? "eager" : "lazy"}
    />
  ) : (
    <div className="unpictured">
      <FolderCode aria-hidden="true" />
      <span>{p.category}</span>
    </div>
  );
}
export function WorkCard({ project: p }) {
  const href = "/projects/" + p.slug;
  return (
    <article className="workCard">
      <PublicLink
        className="workShot"
        href={href}
        aria-label={"Preview " + p.title}
      >
        <ProjectImage project={p} />
      </PublicLink>
      <div className="workBody">
        <div className="workMeta">
          <span>{p.category}</span>
          {p.status && <small>{p.status}</small>}
        </div>
        <h3>
          <PublicLink href={href}>{p.title}</PublicLink>
        </h3>
        <p>{p.summary}</p>
        <div className="workLinks">
          <PublicLink href={href}>
            Project details <ArrowRight />
          </PublicLink>
          {p.live && (
            <PublicLink
              href={p.live}
              target="_blank"
              rel="noreferrer"
              aria-label={"Visit " + p.title}
            >
              <ExternalLink />
            </PublicLink>
          )}
        </div>
      </div>
    </article>
  );
}
export function WorkDetails({ project: p, items }) {
  const shots = [
      ...new Set([p.thumbnail, ...(p.screenshots || [])].filter(Boolean)),
    ],
    [active, A] = useState(0);
  return (
    <section className="workDetail">
      <PublicLink className="backLink" href="/projects">
        <ArrowLeft size={16} /> All projects
      </PublicLink>
      <div className="caseHeader">
        <div>
          <div className="workMeta">
            <span>{p.category}</span>
            {p.status && <small>{p.status}</small>}
          </div>
          <h1>{p.title}</h1>
          <p>{p.summary}</p>
        </div>
        <div className="caseActions">
          {[
            ["live", "Visit website", ArrowUpRight],
            ["github", "Source code", Github],
            ["demo", "Watch demo", ExternalLink],
          ].map(
            ([key, title, Glyph]) =>
              p[key] && (
                <PublicLink
                  className={key === "live" ? "btn" : "outline"}
                  key={key}
                  href={p[key]}
                  rel="noreferrer"
                  target="_blank"
                >
                  {title}
                  <Glyph size={16} />
                </PublicLink>
              ),
          )}
        </div>
      </div>
      {shots.length > 0 && (
        <div className="caseGallery">
          <PublicLink href={shots[active]} target="_blank" rel="noreferrer">
            <img
              alt={p.title + " screenshot " + (active + 1)}
              src={shots[active]}
            />
          </PublicLink>
          {shots.length > 1 && (
            <div>
              {shots.map((src, i) => (
                <button
                  key={src}
                  aria-label={"Select screenshot " + (i + 1)}
                  aria-pressed={i === active}
                  onClick={() => A(i)}
                >
                  <img alt="" src={src} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="caseColumns">
        <div>
          {p.description && (
            <>
              <h2>Overview</h2>
              <p>{p.description}</p>
            </>
          )}
          {!!p.features?.length && (
            <>
              <h2>Features</h2>
              <ul>
                {p.features.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div>
          {!!p.technologies?.length && (
            <>
              <h2>Technologies</h2>
              <div className="techChips">
                {p.technologies.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            </>
          )}
          {p.completion && <p>Completed {p.completion}</p>}
        </div>
      </div>
      {!!p.related?.length && (
        <div className="workGrid">
          {items
            .filter((r) => p.related.includes(r.slug))
            .map((r) => (
              <WorkCard key={r.slug} project={r} />
            ))}
        </div>
      )}
    </section>
  );
}
export function Credentials({ records, heading }) {
  return (
    <>
      <h2>{heading || "Certificates & achievements"}</h2>
      <div className="credentialGrid">
        {records.map((c) => {
          const cover =
            c.cover ||
            (/^\/original\/certificates\/(python|c|sql-server)\.pdf$/.test(
              c.file,
            )
              ? c.file.replace(/\.pdf$/, ".webp")
              : "");
          return (
            <article className="credentialCard" key={c._id}>
              <div className="credentialPaper">
                {cover ? (
                  <img
                    src={cover}
                    alt={c.title + " certificate"}
                    loading="lazy"
                  />
                ) : (
                  <iframe
                    src={c.file + "#toolbar=0"}
                    loading="lazy"
                    title={c.title}
                  />
                )}
              </div>
              <div className="credentialBody">
                <FileBadge size={22} />
                <h3>{c.title}</h3>
                {[c.issuer, c.issued, c.expiry, c.credential, c.description]
                  .filter(Boolean)
                  .map((t, i) => (
                    <p key={i}>{t}</p>
                  ))}
                <div className="credentialActions">
                  <PublicLink
                    className="outline"
                    href={c.file}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View certificate <ExternalLink size={14} />
                  </PublicLink>
                  {c.downloadable && (
                    <PublicLink
                      className="downloadAction"
                      download
                      href={c.file}
                    >
                      <Download size={15} />
                      Download
                    </PublicLink>
                  )}
                  {c.verification && (
                    <PublicLink href={c.verification}>
                      Verify credential
                    </PublicLink>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
export function ServiceDirectory({ items, heading, Icon }) {
  return (
    <>
      <h2>{heading || "Services"}</h2>
      <div className="serviceDirectory">
        {items.map((s) => (
          <article key={s._id}>
            <div className="serviceGlyph">
              <Icon name={s.icon} />
            </div>
            <div>
              <h3>{s.title}</h3>
              {s.image && <img src={s.image} alt="" loading="lazy" />}
              {s.summary && <p>{s.summary}</p>}
              {(s.description || s.features?.length || s.pricing) && (
                <details>
                  <summary>Service details</summary>
                  <p>{s.description}</p>
                  {s.features?.map((t) => (
                    <p key={t}>
                      <Check size={14} /> {t}
                    </p>
                  ))}
                  {s.pricing && <strong>{s.pricing}</strong>}
                </details>
              )}
              <PublicLink
                href={"/?service=" + encodeURIComponent(s.slug) + "#contact"}
              >
                {s.enquiryLabel || "Enquire"} <ArrowUpRight size={14} />
              </PublicLink>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
export function ContactInfo({ profile: p, heading, social }) {
  return (
    <div className="contactInfo">
      <h3>{heading || "Get in touch"}</h3>
      <dl>
        {[
          [Mail, "Email", p.email, "mailto:"],
          [Phone, "Phone", p.phone, "tel:"],
          [MapPin, "Location", p.location, ""],
        ]
          .filter((x) => x[2])
          .map(([Glyph, label, value, scheme]) => (
            <div key={label}>
              <Glyph />
              <dt>{label}</dt>
              <dd>
                {scheme ? (
                  <PublicLink href={scheme + value}>{value}</PublicLink>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
      </dl>
      {social}
    </div>
  );
}
export function StudioFooter({ site, brand, profile, config, Mark, social }) {
  return (
    <footer className="studioFooter">
      <div className="footerColumns">
        <div>
          <Mark b={brand} slot="footerLogo" />
          <p>{brand.introduction}</p>
          {social}
        </div>
        <div>
          <h3>{config.footerHeading || "Explore"}</h3>
          <nav>
            {site.navigation.map((n) => (
              <PublicLink key={n._id} href={n.link || "/#" + n.section}>
                {n.title}
              </PublicLink>
            ))}
          </nav>
        </div>
        <div>
          <h3>{config.footerConnect || "Connect"}</h3>
          <PublicLink href={"mailto:" + profile.email}>
            {profile.email}
          </PublicLink>
          <p>{profile.location}</p>
          <PublicLink className="outline" href="/#contact">
            {brand.enquiryLabel || "Start a project"}
            <ArrowRight size={15} />
          </PublicLink>
        </div>
      </div>
      <div className="footerLegal">
        <span>
          © {new Date().getFullYear()} {brand.title}
        </span>
        <PublicLink href="/privacy">
          {config.privacyLabel || "Privacy policy"}
        </PublicLink>
        {config.terms && (
          <PublicLink href="/terms">{config.termsLabel || "Terms"}</PublicLink>
        )}
      </div>
    </footer>
  );
}
