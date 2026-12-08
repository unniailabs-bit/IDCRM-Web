// QA-058: serve uploaded files safely.
// - Only files INSIDE the given upload folders are served ("/uploads/../server.js" used to return the
//   app's own files, including config/serviceAccountKey.json).
// - The browser may not guess the type (nosniff) and may not run scripts from the file (CSP; not on PDFs).
// - Anything that is not an image, PDF, audio or video is sent as a download instead of opening in the browser.
const path = require("path");
const fs = require("fs");

const INLINE = new Set([
  ".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp",
  ".pdf",
  ".mp4", ".m4v", ".mov", ".webm", ".mp3", ".m4a", ".wav", ".ogg",
]);
const CSP = "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'";

function insideRoot(root, rel) {
  const base = path.resolve(root);
  const abs = path.resolve(base, rel);
  return abs.startsWith(base + path.sep) ? abs : null;
}

function serveUpload(roots) {
  return (req, res) => {
    const raw = req.path.replace(/^\/+/, "");
    let decoded = raw;
    try { decoded = decodeURIComponent(raw); } catch (_) { /* keep raw */ }
    for (const rel of new Set([raw, decoded])) {
      if (!rel || rel.includes("\0")) continue;
      for (const root of roots) {
        const abs = insideRoot(root, rel);
        if (abs && fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          res.set("X-Content-Type-Options", "nosniff");
          // no CSP on PDFs: it can stop the browser's built-in PDF viewer, and a PDF cannot run page scripts
          if (path.extname(abs).toLowerCase() !== ".pdf") res.set("Content-Security-Policy", CSP);
          if (!INLINE.has(path.extname(abs).toLowerCase())) res.attachment(path.basename(abs));
          return res.sendFile(abs);
        }
      }
    }
    return res.status(404).json({ success: false, message: "File not found" });
  };
}

module.exports = { serveUpload, INLINE };
