// QA-013: JSON replies for errors that never reach a route's own try/catch (Express's built-in handler
// answers with an HTML page, which the app and the website cannot read):
//   - unknown address                          -> 404
//   - broken / too large / wrongly encoded body -> 400 / 413 / 415
//   - upload errors (multer): file too large -> 413; wrong field name, too many files -> 400
//   - errors marked as the caller's fault (err.status 4xx, e.g. an upload filter's "Only images ... are allowed",
//     CORS refusal) -> that status with that message
//   - anything else -> 500 with a generic message; the details go to the server log only.
// Reply shape: { success: false, message }, which the app (`data['message']`) and the website already read.
// Register notFound and errorHandler after every route.
"use strict";

// An error the caller caused, with a message that is safe to show. Use in upload filters etc.:
//   cb(clientError("Only images (jpeg, jpg, png) are allowed"))
function clientError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

const BODY_ERRORS = {
  "entity.parse.failed": [400, "Invalid JSON in request body"],
  "entity.too.large": [413, "Request body is too large"],
  "encoding.unsupported": [415, "Unsupported content encoding"],
  "charset.unsupported": [415, "Unsupported charset"],
  "parameters.too.many": [413, "Too many parameters in request body"],
  "request.size.invalid": [400, "Request body size does not match Content-Length"],
  "request.aborted": [400, "Request was aborted"],
};

const UPLOAD_ERRORS = {
  LIMIT_FILE_SIZE: [413, "File is too large. Please choose a smaller file."],
  LIMIT_FILE_COUNT: [400, "Too many files"],
  LIMIT_PART_COUNT: [400, "Too many parts in the upload"],
  LIMIT_FIELD_KEY: [400, "A form field name is too long"],
  LIMIT_FIELD_VALUE: [400, "A form field value is too long"],
  LIMIT_FIELD_COUNT: [400, "Too many form fields"],
  MISSING_FIELD_NAME: [400, "A file was sent without a field name"],
};

const pathOf = (req) => String(req.originalUrl || req.url || "").split("?")[0];

function notFound(req, res) {
  res.status(404).json({ success: false, message: "Not found" });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err); // reply already started: let Express close the connection

  let status;
  let message;
  if (err && BODY_ERRORS[err.type]) {
    [status, message] = BODY_ERRORS[err.type];
  } else if (err && err.name === "MulterError") {
    if (err.code === "LIMIT_UNEXPECTED_FILE") {
      status = 400;
      message = `Unexpected file field${err.field ? ` "${err.field}"` : ""} (wrong field name or too many files)`;
    } else {
      [status, message] = UPLOAD_ERRORS[err.code] || [400, "Invalid upload"];
    }
  } else {
    const s = Number(err && (err.status || err.statusCode));
    if (s >= 400 && s < 500) {
      status = s;
      message = (err.expose !== false && err.message) || "Bad request";
    } else {
      status = 500;
      message = "Something went wrong. Please try again.";
    }
  }

  const where = `${req.method} ${pathOf(req)}`;
  if (status >= 500) {
    // stack only (no error object dump: database errors carry the SQL and its values)
    console.error(`[error] 500 ${where}:`, (err && err.stack) || String(err));
  } else {
    console.warn(`[client error] ${status} ${where}: ${message}`);
  }
  res.status(status).json({ success: false, message });
}

module.exports = { notFound, errorHandler, clientError };
