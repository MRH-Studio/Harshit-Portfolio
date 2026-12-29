import multer from "multer";
import sharp from "sharp";
import { PDFDocument, PDFName } from "pdf-lib";
import path from "node:path";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fail, forms } from "./model.js";

export const root = path.resolve(process.env.DATA_DIR || "/data");
export const folders = [
  "branding/logos",
  "branding/favicons",
  "profile",
  "projects/thumbnails",
  "projects/screenshots",
  "certificates",
  "resumes",
  "media",
  "ecosystem",
];
export async function prepare() {
  for (const folder of [...folders, "config", "logs", "temp"])
    await fs.mkdir(path.join(root, folder), { recursive: true, mode: 0o750 });
}
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 2 },
}).single("file");
export const receive = (req, res, next) =>
  upload(req, res, (e) =>
    e
      ? next(
          Object.assign(new Error("Upload limit is one file up to 10 MB."), {
            status: 400,
          }),
        )
      : next(),
  );
export async function saveMedia(db, req) {
  const file = req.file,
    folder = req.body.folder || "media";
  if (!file || !folders.includes(folder))
    fail("Choose a file and a media folder.");
  const suffix = path.extname(file.originalname).toLowerCase(),
    previous = req.params.id
      ? await db.collection("media").findOne({ _id: req.params.id })
      : null;
  if (req.params.id && !previous) fail("Media not found.", 404);
  let bytes = file.buffer,
    mime = file.mimetype;
  if (folder === "ecosystem" && suffix === ".svg" && mime === "image/svg+xml") {
    const svg = bytes.toString("utf8").trim();
    if (
      !/^(?:<\?xml[^?]*\?>\s*)?<svg\b/i.test(svg) ||
      !/<\/svg>$/i.test(svg) ||
      /<!DOCTYPE|<!ENTITY|<script\b|<foreignObject\b|\son\w+\s*=/i.test(svg)
    ) {
      fail("Choose a standalone SVG animation without scripts.");
    }
  } else if (
    suffix === ".pdf" &&
    mime === "application/pdf" &&
    bytes.subarray(0, 5).toString() === "%PDF-"
  ) {
    try {
      const pdf = await PDFDocument.load(bytes);
      if (!pdf.getPageCount()) throw Error();
      for (const [, obj] of pdf.context.enumerateIndirectObjects()) {
        const dict = obj.dict || obj;
        if (dict.entries)
          for (const [k, v] of dict.entries())
            if (
              [
                "/JS",
                "/JavaScript",
                "/AA",
                "/OpenAction",
                "/EmbeddedFiles",
                "/RichMediaContent",
                "/XFA",
              ].includes(k.toString()) ||
              [
                "/Launch",
                "/JavaScript",
                "/GoToR",
                "/SubmitForm",
                "/ImportData",
                "/EmbeddedFile",
              ].includes(v.toString())
            )
              throw Error();
      }
    } catch {
      fail("Upload a readable PDF without active content or attachments.");
    }
  } else {
    const accepted = {
      ".png": ["image/png", "png"],
      ".jpg": ["image/jpeg", "jpeg"],
      ".jpeg": ["image/jpeg", "jpeg"],
      ".webp": ["image/webp", "webp"],
    };
    const expected = accepted[suffix];
    if (!expected || mime !== expected[0] || folder === "resumes")
      fail("Choose a supported JPEG, PNG, WebP or PDF.");
    try {
      const img = sharp(bytes, { limitInputPixels: 32000000 });
      if ((await img.metadata()).format !== expected[1]) throw Error();
      bytes = await img
        .rotate()
        .resize({
          width: 2400,
          height: 2400,
          fit: "inside",
          withoutEnlargement: true,
        })
        .toFormat(expected[1])
        .toBuffer();
    } catch {
      fail("The image content does not match its format.");
    }
  }
  if (previous && previous.mime !== mime)
    fail("Replacement must use the same media type.");
  const _id = previous?._id || randomUUID(),
    stored = folder + "/" + randomUUID() + suffix;
  await fs.writeFile(path.join(root, stored), bytes, {
    flag: "wx",
    mode: 0o640,
  });
  try {
    await db.collection("media").updateOne(
      { _id },
      {
        $set: {
          stored,
          mime,
          title: path.basename(file.originalname),
          size: bytes.length,
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
  } catch (e) {
    await fs.unlink(path.join(root, stored));
    throw e;
  }
  if (previous)
    await fs.unlink(path.join(root, previous.stored)).catch(() => {});
  return { _id, url: "/media/" + _id };
}
export async function removeMedia(db, id) {
  const url = "/media/" + id;
  for (const type of [...Object.keys(forms), "reviews"]) {
    const keys =
      type === "reviews"
        ? ["avatar_url"]
        : forms[type]
            .split(" ")
            .filter((s) => s.includes(":asset"))
            .map((s) => s.split(":")[0]);
    if (
      keys.length &&
      (await db.collection(type).findOne({
        $or: keys.flatMap((k) => [{ [k]: url }, { ["draft." + k]: url }]),
      }))
    )
      fail("Remove content references before deleting this file.", 409);
  }
  const rec = await db.collection("media").findOneAndDelete({ _id: id });
  if (!rec) fail("File not found.", 404);
  await fs.unlink(path.join(root, rec.stored));
}
