// QA-025: the mobile API used to answer every failure with HTTP 200 + { success: false, message }, including
// server errors caught in try/catch. Monitoring (Cloud Run status codes) could not see them, and clients could
// not tell a failure from a success by the status code.
//
// App 1.0.7 and later send the header `X-Api-Errors: http` and get real status codes (400, 401, 403, 404, 409,
// 500, ...). Older app versions (1.0.6 and earlier, still on phones) don't send it and keep getting HTTP 200 with
// the same body, because their screens read the message only from 200 replies.
// For those legacy replies, server errors are still made visible: the reply gets the header `X-Error: server`
// and one log line "[mobile 200-error] METHOD /path".
//
// In a controller:  return res.status(res.errorStatus(404)).json({ success: false, message: "..." });
// Once old app versions are gone, errorStatus can simply return `code`.
"use strict";

function appErrorStatus(req, res, next) {
  const http = String(req.get("X-Api-Errors") || "").toLowerCase() === "http";
  res.vary("X-Api-Errors");
  res.errorStatus = (code) => {
    if (code >= 500) res.set("X-Error", "server");
    if (http) return code;
    if (code >= 500) console.error(`[mobile 200-error] ${req.method} ${req.originalUrl.split("?")[0]}`);
    return 200;
  };
  next();
}

module.exports = { appErrorStatus };
