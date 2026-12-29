import { GoogleAuth } from "google-auth-library";
import { randomUUID } from "node:crypto";
import { headers, fail, string, validURL } from "./model.js";

const defaults = {
  url: "",
  tab: "Reviews",
  enabled: false,
  interval: 15,
  submission: true,
  defaultMessage: "My experience with MRH Studio was...",
  lastError: "",
  failures: 0,
};
export async function settings(db) {
  return {
    ...defaults,
    ...(await db.collection("integrations").findOne({ _id: "sheets" })),
  };
}
function target(data) {
  const url = string(data.url, 400);
  const match =
    /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:\/[^\s]*)?$/.exec(
      url,
    );
  const tab = string(data.tab, 80);
  if (!match || !tab || /[\[\]:*?/\\]/.test(tab))
    fail("Enter a Google spreadsheet URL and a valid tab name.");
  return { id: match[1], url, tab, key: match[1] + ":" + tab };
}
async function connection(data) {
  const cfg = target(data);
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS)
    fail("Configure the service account credential file.", 503);
  const auth = new GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const client = await auth.getClient();
  const base = "https://sheets.googleapis.com/v4/spreadsheets/" + cfg.id;
  async function request(path, method = "GET", body) {
    try {
      return (
        await client.request({
          url: base + path,
          method,
          data: body,
          timeout: 15000,
          retry: false,
        })
      ).data;
    } catch {
      fail(
        "Google Sheets request failed. Check credentials, editor access, tab name and API availability.",
        502,
      );
    }
  }
  const range = (cells) =>
    "/values/" +
    encodeURIComponent("'" + cfg.tab.replaceAll("'", "''") + "'!" + cells);
  async function rows(cells) {
    return (await request(range(cells))).values || [];
  }
  async function check() {
    const [row] = await rows("A1:R1");
    if (JSON.stringify(row) !== JSON.stringify(headers))
      fail("The header row must match the documented 17 columns.");
  }
  async function write(row, values) {
    await request(
      range("A" + row + ":Q" + row) + "?valueInputOption=RAW",
      "PUT",
      { values: [values] },
    );
  }
  return {
    cfg,
    request,
    rows,
    check,
    write,
    append: (values) =>
      request(
        range("A:Q") +
          ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
        "POST",
        { values: [values] },
      ),
  };
}
let busy = false;
export async function exclusive(fn) {
  if (busy) fail("A synchronization operation is running.", 409);
  busy = true;
  try {
    return await fn();
  } finally {
    busy = false;
  }
}
const states = ["pending", "approved", "rejected", "archived"];
export function reviewData(row) {
  const rec = Object.fromEntries(
    headers.map((k, i) => [k, String(row[i] ?? "").trim()]),
  );
  const date = (v) =>
    /^\d{4}-\d\d-\d\dT/.test(v) && Number.isFinite(Date.parse(v));
  if (
    !rec.reviewer_name ||
    !rec.review_text ||
    rec.review_text.length > 6000 ||
    !/^[1-5]$/.test(rec.rating) ||
    !states.includes(rec.status) ||
    !["TRUE", "FALSE"].includes(rec.consent_to_publish) ||
    !["TRUE", "FALSE"].includes(rec.featured) ||
    !["sheet", "website"].includes(rec.source) ||
    !date(rec.created_at) ||
    !date(rec.updated_at) ||
    (rec.avatar_url && !validURL(rec.avatar_url))
  )
    return null;
  return {
    ...rec,
    rating: Number(rec.rating),
    featured: rec.featured === "TRUE",
    consent_to_publish: rec.consent_to_publish === "TRUE",
  };
}
export async function sheetAction(db, action, data) {
  return exclusive(async () => {
    const col = db.collection("integrations"),
      reviews = db.collection("reviews"),
      old = await settings(db);
    if (action === "preferences") {
      const interval = Number(data.interval);
      if (!Number.isInteger(interval) || interval < 1 || interval > 1440)
        fail("Choose a synchronization interval of 1–1440 minutes.");
      await col.updateOne(
        { _id: "sheets" },
        {
          $set: {
            enabled: data.enabled === true,
            submission: data.submission === true,
            interval,
            defaultMessage: string(data.defaultMessage, 6000),
          },
        },
        { upsert: true },
      );
      return;
    }
    const api = await connection(action === "sync" ? old : data);
    if (action === "test") {
      await api.rows("A1:A1");
      await api.request(":batchUpdate", "POST", { requests: [] });
      return;
    }
    await api.check();
    if (action === "schema") return;
    if (action === "activate") {
      if (data.confirm !== true) fail("Confirm spreadsheet activation.");
      await api.request(":batchUpdate", "POST", { requests: [] });
      await col.updateOne(
        { _id: "sheets" },
        {
          $set: {
            ...api.cfg,
            lastSuccess: null,
            lastError: "",
            failures: 0,
            nextSync: new Date(),
          },
        },
        { upsert: true },
      );
      await reviews.updateMany(
        { sheetKey: "" },
        { $set: { sheetKey: api.cfg.key } },
      );
      return;
    }
    if (action !== "sync") fail("Unknown operation.");
    await reviews.updateMany(
      { sheetKey: "" },
      { $set: { sheetKey: api.cfg.key } },
    );
    const rows = await api.rows("A2:Q"),
      positions = new Map(),
      duplicates = new Set();
    rows.forEach((row, i) => {
      if (row[0]) {
        if (positions.has(row[0])) duplicates.add(row[0]);
        positions.set(row[0], i + 2);
      }
    });
    if (duplicates.size)
      fail(
        "Duplicate review IDs in the spreadsheet. Correct them before syncing.",
      );
    let invalid = 0;
    for (const [i, row] of rows.entries()) {
      if (row.every((v) => !String(v).trim())) continue;
      const rec = reviewData(row);
      if (!rec) {
        invalid++;
        if (row[0])
          await reviews.updateOne(
            {
              sheetKey: api.cfg.key,
              review_id: row[0],
              source: "sheet",
              dirty: false,
            },
            { $set: { status: "pending", consent_to_publish: false } },
          );
        continue;
      }
      if (!rec.review_id) {
        if (rec.source !== "sheet") {
          invalid++;
          continue;
        }
        rec.review_id = randomUUID();
        await api.write(
          i + 2,
          headers.map((k) =>
            k === "review_id" ? rec.review_id : (row[headers.indexOf(k)] ?? ""),
          ),
        );
        positions.set(rec.review_id, i + 2);
      }
      const query = { review_id: rec.review_id, sheetKey: api.cfg.key };
      const local = await reviews.findOne(query);
      if (local?.dirty || local?.deleted) continue;
      if (local?.source === "website") {
        await reviews.updateOne(
          { ...query, dirty: false },
          {
            $set: {
              status: rec.status,
              featured: rec.featured,
              admin_reply: rec.admin_reply,
              consent_to_publish:
                local.originalConsent && rec.consent_to_publish,
            },
          },
        );
        continue;
      }
      if (rec.source !== "sheet") {
        invalid++;
        continue;
      }
      await reviews.updateOne(
        query,
        { $set: { ...rec, dirty: false }, $setOnInsert: { _id: randomUUID() } },
        { upsert: true },
      );
    }
    for await (const rec of reviews.find({
      sheetKey: api.cfg.key,
      dirty: true,
    })) {
      const row = headers.map((k) =>
        typeof rec[k] === "boolean"
          ? String(rec[k]).toUpperCase()
          : (rec[k] ?? ""),
      );
      const position = positions.get(rec.review_id);
      if (position) await api.write(position, row);
      else await api.append(row);
      await reviews.updateOne(
        { _id: rec._id, updated_at: rec.updated_at },
        { $set: { dirty: false } },
      );
    }
    // Deleting a row in Sheets withdraws its imported review.
    await reviews.updateMany(
      {
        sheetKey: api.cfg.key,
        source: "sheet",
        review_id: { $nin: [...positions.keys()] },
        dirty: false,
      },
      { $set: { status: "archived" } },
    );
    await col.updateOne(
      { _id: "sheets" },
      {
        $set: {
          lastSuccess: new Date(),
          lastError: invalid ? invalid + " invalid row(s) skipped." : "",
          failures: 0,
          nextSync: new Date(Date.now() + old.interval * 60000),
        },
      },
    );
  });
}
export async function synchronize(db) {
  try {
    await sheetAction(db, "sync", {});
  } catch (e) {
    if (e.status !== 409) {
      const old = await settings(db);
      await db
        .collection("integrations")
        .updateOne(
          { _id: "sheets" },
          {
            $set: {
              lastError: e.status ? e.message : "Synchronization failed.",
              failures: old.failures + 1,
              nextSync: new Date(
                Date.now() +
                  60000 * Math.min(60, 2 ** Math.min(6, old.failures)),
              ),
            },
          },
          { upsert: true },
        );
    }
    throw e;
  }
}
