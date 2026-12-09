// QA-062: standard security headers on every API response.
// Written out here instead of the "helmet" package: helmet's default Cross-Origin-Resource-Policy
// would stop the website from showing images that this API serves from /uploads.
function securityHeaders(req, res, next) {
  res.setHeader("Strict-Transport-Security", "max-age=31536000");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  // /uploads: files the website shows in its own pages (images, videos, a PDF preview in a frame);
  // utils/serveUpload.js sets their policy per file type (QA-058), so no frame or page policy here
  if (!req.path.startsWith("/uploads")) {
    // JSON answers: nothing in them may load or frame anything
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  }
  next();
}

module.exports = { securityHeaders };
