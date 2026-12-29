import React from "react";
export const dateIST = (v) =>
  v
    ? new Date(v).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      }) + " IST"
    : "";
export function Library({ type, items, open, remove, save }) {
  if (!items.length)
    return <div className="cmsEmpty">No matching records.</div>;
  if (type === "audit_logs")
    return (
      <div className="logTable">
        <table>
          <thead>
            <tr>
              <th>Time (IST)</th>
              <th>Action</th>
              <th>Record</th>
            </tr>
          </thead>
          <tbody>
            {items.map((x) => (
              <tr key={x._id}>
                <td>{dateIST(x.at)}</td>
                <td>{x.action}</td>
                <td>{x.record || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  const grouped =
    type === "skills"
      ? Object.groupBy(items, (x) => x.category || "Uncategorized")
      : { "": items };
  return Object.entries(grouped).map(([group, rows]) => (
    <div key={group}>
      {group && <h2>{group}</h2>}
      <div className={"cmsLibrary library-" + type}>
        {rows.map((x) => {
          const url =
            type === "media"
              ? "/media/" + x._id
              : x.thumbnail || x.cover || x.file || x.image;
          return (
            <article key={x._id}>
              {url &&
                (x.mime === "application/pdf" || url.endsWith(".pdf") ? (
                  <iframe title={x.title} src={url + "#toolbar=0"} />
                ) : (
                  <img src={url} alt="" loading="lazy" />
                ))}
              <div className="recordBody">
                <small>
                  {type === "reviews"
                    ? "★".repeat(x.rating) + " · " + x.status
                    : type === "enquiries"
                      ? x.read
                        ? "Read"
                        : "Unread"
                      : type === "media"
                        ? x.mime
                        : x.category || x.section || x.status || ""}
                </small>
                <h3>{x.title || x.subject || x.reviewer_name}</h3>
                {type === "projects" && <p>{x.summary}</p>}
                {type === "reviews" && <blockquote>{x.review_text}</blockquote>}
                {type === "enquiries" && (
                  <p>
                    {x.name} · {x.email}
                    <br />
                    {x.message}
                  </p>
                )}
                {type === "navigation" && (
                  <div className="navControls">
                    <label>
                      Order
                      <input
                        type="number"
                        defaultValue={x.order}
                        onBlur={(e) => {
                          const order = Number(e.target.value);
                          if (order !== x.order) save(x, { order });
                        }}
                      />
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={x.visible}
                        onChange={(e) => save(x, { visible: e.target.checked })}
                      />
                      Visible
                    </label>
                  </div>
                )}
                {type === "media" && (
                  <a href={url} target="_blank" rel="noreferrer">
                    View original
                  </a>
                )}
                <div className="recordActions">
                  <button onClick={() => open(x)}>
                    {type === "reviews"
                      ? "Moderate"
                      : type === "media"
                        ? "Replace"
                        : type === "enquiries"
                          ? "Read enquiry"
                          : "Edit"}
                  </button>
                  {x.draft && <small>Saved draft</small>}
                  <details>
                    <summary>More</summary>
                    <button className="danger" onClick={() => remove(x)}>
                      Delete
                    </button>
                  </details>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  ));
}
