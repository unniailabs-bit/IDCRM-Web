// NEW-37: photos and files in teacher <-> parent chat.
//
// - Upload: one file per message (field "file"), at most 10 MB; photos (jpg, png, ...), PDF, Word and Excel.
//   The extension must be allowed AND the file's first bytes must match it (a renamed .exe is refused).
// - Storage: uploads/chat/<school_id>/<time>-<safe name>. In production uploads/ is the idcrm-app bucket.
// - Privacy: chat files are NOT served by the public /uploads handler (serveUpload refuses the chat folder).
//   They are opened only through /api/chat-files/:id/:name with a signed link that expires. The link is given
//   only in the chat-history replies, which already check that the caller is that teacher or that parent.
// - Clean-up: a file is deleted on 1 June after the academic year (April-March, India dates) it was sent in.
//   The message stays; the app then shows "file no longer available".
"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const { QueryTypes } = require("sequelize");
const { IMAGES, PDF, allowExtensions, withUploadErrors } = require("../middleware/uploadTypes");
const { indiaParts } = require("./indiaTime");

const UPLOADS_ROOT = path.join(__dirname, "..", "uploads");
const CHAT_DIR = "chat";
const MAX_BYTES = 10 * 1024 * 1024;
const DOCUMENTS = [".doc", ".docx", ".xls", ".xlsx"];
const ALLOWED = [...IMAGES, ...PDF, ...DOCUMENTS];
const LINK_HOURS = 1; // a link stays valid for 1-2 hours (rounded to the hour, so it is stable for caching)

function typeOfExt(ext) {
  ext = String(ext || "").toLowerCase();
  if (IMAGES.includes(ext)) return "image";
  if (PDF.includes(ext)) return "pdf";
  if (DOCUMENTS.includes(ext)) return "document";
  return null;
}

// The first bytes of each allowed type.
function contentMatches(filePath, ext) {
  let head;
  try {
    const fd = fs.openSync(filePath, "r");
    head = Buffer.alloc(16);
    fs.readSync(fd, head, 0, 16, 0);
    fs.closeSync(fd);
  } catch (_) {
    return false;
  }
  const starts = (...bytes) => bytes.every((b, i) => head[i] === b);
  const ascii = (s, at = 0) => head.toString("latin1", at, at + s.length) === s;
  switch (String(ext).toLowerCase()) {
    case ".jpg": case ".jpeg": return starts(0xff, 0xd8, 0xff);
    case ".png": return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case ".gif": return ascii("GIF87a") || ascii("GIF89a");
    case ".webp": return ascii("RIFF") && ascii("WEBP", 8);
    case ".bmp": return ascii("BM");
    case ".heic": case ".heif": return ascii("ftyp", 4) && ["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(head.toString("latin1", 8, 12));
    case ".pdf": return ascii("%PDF-");
    case ".docx": case ".xlsx": return starts(0x50, 0x4b, 0x03, 0x04); // zip container
    case ".doc": case ".xls": return starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1); // old Office
    default: return false;
  }
}

// Text stored with a file sent without a caption, so older app versions (text only) still show something.
function attachmentLabel(type, name) {
  if (!type) return null;
  return type === "image" ? "📷 Photo" : `📄 ${name || "File"}`;
}

// 1 June after the academic year (1 April - 31 March, India dates) the file was sent in, as YYYY-MM-DD.
function chatFileDeleteDate(now = new Date()) {
  const { year, month } = indiaParts(now);
  const yearEnds = month >= 4 ? year + 1 : year; // the academic year ends on 31 March of this year
  return `${yearEnds}-06-01`;
}

const safeName = (original) =>
  path.basename(String(original || "file")).replace(/[^A-Za-z0-9._-]/g, "_").slice(-100) || "file";

// --- signed links ---
const signingKey = () =>
  crypto.createHmac("sha256", String(process.env.JWT_SECRET || "")).update("chat-file-links-v1").digest();

const sign = (id, exp) => crypto.createHmac("sha256", signingKey()).update(`${id}.${exp}`).digest("hex").slice(0, 40);

// "api/chat-files/<id>/<name>?exp=..&sig=.." (relative to the API's address; the app adds its base URL).
function signedFileUrl(id, name, now = Date.now()) {
  const hour = 3600 * 1000;
  const exp = Math.floor((Math.ceil(now / hour) * hour + LINK_HOURS * hour) / 1000);
  return `api/chat-files/${id}/${encodeURIComponent(name || "file")}?exp=${exp}&sig=${sign(id, exp)}`;
}

function verifySignature(id, exp, sig, now = Date.now()) {
  if (!/^\d+$/.test(String(id)) || !/^\d+$/.test(String(exp)) || typeof sig !== "string") return false;
  if (Number(exp) * 1000 < now) return false;
  const good = Buffer.from(sign(id, exp));
  const given = Buffer.from(sig);
  return good.length === given.length && crypto.timingSafeEqual(good, given);
}

// A message row as the app gets it: no file path, plus a signed link and the label.
function publicChatMessage(row) {
  const { attachment_path, attachment_delete_at, ...out } = row;
  if (row.attachment_type) {
    out.attachment_url = attachment_path ? signedFileUrl(row.id, row.attachment_name) : null;
    out.attachment_available = Boolean(attachment_path);
    out.attachment_label = attachmentLabel(row.attachment_type, row.attachment_name);
  }
  return out;
}

// --- upload middleware (after the role's auth middleware, which sets req.teacher or req.student) ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const schoolId = Number((req.teacher || req.student || {}).school_id);
    if (!Number.isInteger(schoolId) || schoolId <= 0) return cb(new Error("No school for this login"));
    const dir = path.join(UPLOADS_ROOT, CHAT_DIR, String(schoolId));
    fs.mkdir(dir, { recursive: true }, (err) => cb(err, dir));
  },
  filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safeName(file.originalname)}`),
});

const multerSingle = multer({ storage, limits: { fileSize: MAX_BYTES, files: 1 }, fileFilter: allowExtensions(ALLOWED) }).single("file");

// Upload errors -> 400 JSON (too large gets a plain message), then the content check.
function chatUpload(req, res, next) {
  withUploadErrors((rq, rs, cb) =>
    multerSingle(rq, rs, (err) => {
      if (err && err.code === "LIMIT_FILE_SIZE") {
        return rs.status(400).json({ success: false, message: "File is too large. The limit is 10 MB." });
      }
      cb(err);
    })
  )(req, res, () => {
    if (!req.file) return next();
    const ext = path.extname(req.file.originalname || "").toLowerCase();
    if (!contentMatches(req.file.path, ext)) {
      discardUpload(req);
      return res.status(400).json({ success: false, message: "This file could not be read as a photo, PDF, Word or Excel file." });
    }
    req.chatFile = {
      attachment_path: path.relative(UPLOADS_ROOT, req.file.path).split(path.sep).join("/"),
      attachment_name: safeName(req.file.originalname),
      attachment_type: typeOfExt(ext),
      attachment_size: req.file.size,
      attachment_delete_at: chatFileDeleteDate(),
    };
    next();
  });
}

function discardUpload(req) {
  if (req.file && req.file.path) fs.unlink(req.file.path, () => {});
}

// Absolute path of a stored chat file, or null when it would be outside the chat folder.
function storedFilePath(relPath) {
  if (typeof relPath !== "string" || !relPath) return null;
  const base = path.resolve(UPLOADS_ROOT, CHAT_DIR);
  const abs = path.resolve(UPLOADS_ROOT, relPath);
  return abs.startsWith(base + path.sep) ? abs : null;
}

// GET /api/chat-files/:id/:name?exp=&sig=  (no login header: the signed link is the permission; it is only
// handed out in chat-history replies to that teacher or that parent, and expires within 2 hours)
async function serveChatFile(req, res) {
  const notFound = () => res.status(404).json({ success: false, message: "File not found or link expired." });
  try {
    const { id } = req.params;
    if (!verifySignature(id, req.query.exp, req.query.sig)) return notFound();
    const sequelize = require("../config/db");
    const [row] = await sequelize.query(
      `SELECT attachment_path, attachment_name, attachment_type FROM teacher_student_messages WHERE id = :id`,
      { replacements: { id: Number(id) }, type: QueryTypes.SELECT }
    );
    const abs = row && storedFilePath(row.attachment_path);
    if (!abs || !fs.existsSync(abs)) return notFound();
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Cache-Control", "private, max-age=3600");
    if (row.attachment_type !== "pdf") res.set("Content-Security-Policy", "default-src 'none'; img-src 'self' data:");
    // photos and PDFs open in the app; Word/Excel are downloads
    if (row.attachment_type === "document") res.attachment(row.attachment_name || path.basename(abs));
    return res.sendFile(abs, { cacheControl: false });
  } catch (error) {
    console.error("Chat file error:", error.message);
    return notFound();
  }
}

// Auto-delete (utils/autoDeleteCleanup.js): remove files past their date, keep the messages.
async function cleanupExpiredChatFiles() {
  const sequelize = require("../config/db");
  const { INDIA_TODAY_SQL } = require("./indiaTime");
  const rows = await sequelize.query(
    `SELECT id, attachment_path FROM teacher_student_messages
      WHERE attachment_path IS NOT NULL AND attachment_delete_at < ${INDIA_TODAY_SQL}`,
    { type: QueryTypes.SELECT }
  );
  if (!rows.length) return 0;
  await sequelize.query(`UPDATE teacher_student_messages SET attachment_path = NULL WHERE id IN (:ids)`, {
    replacements: { ids: rows.map((r) => r.id) },
  });
  for (const r of rows) {
    const abs = storedFilePath(r.attachment_path);
    try {
      if (abs && fs.existsSync(abs)) fs.unlinkSync(abs);
    } catch (error) {
      console.warn("Could not remove expired chat file:", r.attachment_path, error.message);
    }
  }
  return rows.length;
}

module.exports = {
  UPLOADS_ROOT, CHAT_DIR, MAX_BYTES, ALLOWED,
  typeOfExt, contentMatches, attachmentLabel, chatFileDeleteDate,
  signedFileUrl, verifySignature, publicChatMessage,
  chatUpload, discardUpload, storedFilePath, serveChatFile, cleanupExpiredChatFiles,
};
