// QA-062: which websites may call this API from a browser (apps send no Origin and are not affected).
// Exact addresses only: the old check accepted any address containing ".run.app", which anyone can create.
// Extra addresses (e.g. a future custom domain) can be added without a code change: CORS_EXTRA_ORIGINS=a,b
const WEBSITE_ORIGINS = [
  "https://idcrm-web-909168107470.asia-south1.run.app",
  "https://idcrm-web-krhhs27jza-el.a.run.app",
];
// Local development only (never when NODE_ENV=production): localhost and private network addresses
const LOCAL_DEV = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3})(:\d+)?$/;

function allowedOrigins() {
  return [...WEBSITE_ORIGINS, process.env.FRONTEND_URL, ...String(process.env.CORS_EXTRA_ORIGINS || "").split(",")]
    .map((o) => String(o || "").trim().replace(/\/$/, ""))
    .filter(Boolean);
}

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (allowedOrigins().includes(origin)) return true;
  return process.env.NODE_ENV !== "production" && LOCAL_DEV.test(origin);
}

module.exports = { isAllowedOrigin, allowedOrigins };
