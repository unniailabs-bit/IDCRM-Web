// QA-058: file-type allow-lists for uploads.
// Checked by file extension, because the extension is what decides how the file is served later
// (the app sends most files as application/octet-stream, so the MIME type alone can't be trusted either way).
// Web-page / script types are refused even with an allowed extension.
const path = require("path");

const IMAGES = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".heic", ".heif", ".bmp"];
const VIDEOS = [".mp4", ".mov", ".m4v", ".3gp", ".webm", ".mkv", ".avi"];
const PDF = [".pdf"];
const OFFICE = [".doc", ".docx", ".xls", ".xlsx"];
const ZIP = [".zip"];
// NEW-40: match whole web/script types only. A bare /xml/ also matched Word and Excel
// ("application/vnd.openxmlformats-officedocument..."), so .docx/.xlsx sent with their real type were refused.
const BLOCKED_MIME = /^\s*(text\/html|application\/xhtml\+xml|image\/svg\+xml|text\/xml|application\/xml|(text|application)\/(x-)?(javascript|ecmascript)|text\/x-?javascript)\s*(;|$)|\+xml\s*(;|$)/i;

function allowExtensions(list) {
  const allowed = new Set(list);
  return (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (allowed.has(ext) && !BLOCKED_MIME.test(file.mimetype || "")) return cb(null, true);
    const err = new Error(`File type not allowed (${ext || "no extension"}). Allowed: ${[...allowed].join(", ")}`);
    err.code = "FILE_TYPE_NOT_ALLOWED";
    return cb(err);
  };
}

// Runs a multer middleware and turns its errors (type not allowed, too large, wrong field) into a 400 JSON reply
// instead of Express's HTML error page with a 500.
function withUploadErrors(mw) {
  return (req, res, next) =>
    mw(req, res, (err) => {
      if (!err) return next();
      const message = err.code === "FILE_TYPE_NOT_ALLOWED" ? err.message : `Upload error: ${err.message}`;
      return res.status(400).json({ success: false, message });
    });
}

module.exports = { IMAGES, VIDEOS, PDF, OFFICE, ZIP, allowExtensions, withUploadErrors };
