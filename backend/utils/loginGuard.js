// QA-061: brute-force protection for login routes (no extra dependency).
// Counts only WRONG PASSWORDS (HTTP 401, or a 200 reply with success:false saying "invalid password").
// "Not found" replies (the website tries each role in turn) and successful logins are not counted.
//  - per account (email / phone): ACCOUNT_MAX wrong passwords within WINDOW_MS -> that account gets 429
//    until the oldest failure is older than the window; a successful login clears the account's count
//  - per address (req.ip; needs app "trust proxy" = 1 behind Cloud Run): IP_MAX wrong passwords within WINDOW_MS
// Counts are kept in memory, so each server instance counts on its own.
const WINDOW_MS = Number(process.env.LOGIN_GUARD_WINDOW_MS) || 15 * 60 * 1000;
const ACCOUNT_MAX = Number(process.env.LOGIN_GUARD_ACCOUNT_MAX) || 10;
const IP_MAX = Number(process.env.LOGIN_GUARD_IP_MAX) || 100;

const failures = new Map(); // key -> timestamps of wrong passwords (oldest first)

function recent(key, now) {
  const list = failures.get(key);
  if (!list) return [];
  while (list.length && list[0] <= now - WINDOW_MS) list.shift();
  if (!list.length) failures.delete(key);
  return list;
}

function addFailure(key, now) {
  const list = failures.get(key) || [];
  list.push(now);
  failures.set(key, list);
}

// drop old entries now and then so memory stays small
setInterval(() => { const now = Date.now(); for (const key of [...failures.keys()]) recent(key, now); }, 60 * 1000).unref();

const isWrongPassword = (status, body) =>
  status === 401 || (status === 200 && body && body.success === false && /invalid password/i.test(String(body.message || "")));
const isSuccess = (status, body) =>
  status < 400 && body && body.success !== false &&
  !!(body.token || body.selection_token || body.accessToken || (body.data && (body.data.token || body.data.accessToken)));

const byEmail = (req) => String((req.body && req.body.email) || "").trim().toLowerCase();
const byPhone = (req) => String((req.body && (req.body.phone || req.body.father_phone)) || "").replace(/\D/g, "").slice(-10);

function loginGuard(identify = () => "") {
  return (req, res, next) => {
    const now = Date.now();
    const account = identify(req);
    const keys = [["ip:" + (req.ip || ""), IP_MAX]];
    if (account) keys.unshift(["acct:" + account, ACCOUNT_MAX]);

    let waitMs = 0;
    for (const [key, max] of keys) {
      const list = recent(key, now);
      if (list.length >= max) waitMs = Math.max(waitMs, list[list.length - max] + WINDOW_MS - now);
    }
    if (waitMs > 0) {
      const minutes = Math.max(1, Math.ceil(waitMs / 60000));
      res.set("Retry-After", String(Math.ceil(waitMs / 1000)));
      return res.status(429).json({
        success: false,
        message: `Too many failed login attempts. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      });
    }

    const json = res.json.bind(res);
    res.json = (body) => {
      const t = Date.now();
      if (isWrongPassword(res.statusCode, body)) keys.forEach(([key]) => addFailure(key, t));
      else if (account && isSuccess(res.statusCode, body)) failures.delete("acct:" + account);
      return json(body);
    };
    next();
  };
}

module.exports = { loginGuard, byEmail, byPhone, _failures: failures, _limits: { WINDOW_MS, ACCOUNT_MAX, IP_MAX } };
