// QA-051: student photos (student_forms.photo, father_photo, mother_photo, guardian_photo, student_signature)
// are saved as "/uploads/<file>", without the server address, so a change of API address cannot break them.
// Older rows still hold full addresses ("https://<api>/uploads/<file>"); both kinds stay valid.
//
// Mobile API copy of backend/utils/mediaUrls.js. These files are stored by the main API, so the mobile API turns a
// saved "/uploads/..." value of these five fields into "<MEDIA_STORAGE_URL>/uploads/..." (the main API's address)
// in every res.json() reply. The website and the
// app therefore see no change. These five column names exist only in student_forms.
"use strict";

const STUDENT_MEDIA_FIELDS = new Set(["photo", "father_photo", "mother_photo", "guardian_photo", "student_signature"]);
const RELATIVE_UPLOAD = /^\/?uploads\//;

const trimBase = (base) => String(base || "").replace(/\/+$/, "");

// "/uploads/x.jpg" -> "<base>/uploads/x.jpg"; full addresses and anything else are returned unchanged
function toPublicMediaUrl(value, base) {
  if (typeof value !== "string" || !RELATIVE_UPLOAD.test(value)) return value;
  const b = trimBase(base);
  if (!b) return value;
  return b + (value.startsWith("/") ? value : "/" + value);
}

// For saving: an upload address of this server ("<base>/uploads/x.jpg", e.g. sent back unchanged by an edit
// screen) becomes "/uploads/x.jpg". Addresses of other servers are kept as they are.
function toStoredMediaPath(value, base) {
  if (typeof value !== "string") return value;
  const b = trimBase(base);
  if (b && value.startsWith(b + "/uploads/")) return value.slice(b.length);
  return value;
}

// app.set("json replacer", mediaJsonReplacer(() => process.env.MEDIA_STORAGE_URL || process.env.MAIN_BACKEND_URL))
function mediaJsonReplacer(getBase) {
  return function (key, value) {
    if (typeof value === "string" && STUDENT_MEDIA_FIELDS.has(key)) return toPublicMediaUrl(value, getBase());
    return value;
  };
}

const uploadPath = (filename) => `/uploads/${filename}`;

module.exports = { STUDENT_MEDIA_FIELDS, toPublicMediaUrl, toStoredMediaPath, mediaJsonReplacer, uploadPath };
