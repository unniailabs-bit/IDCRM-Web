// QA-065: where the Firebase Admin key comes from.
// 1. FIREBASE_SERVICE_ACCOUNT env var holding the key JSON. On Cloud Run it is filled from Secret Manager
//    (secret "shikshalaya-firebase-admin-key", see cloudbuild.yaml), so the key is never inside the image.
// 2. Fallback for local development only: config/serviceAccountKey.json. That file is excluded from Docker
//    images (.dockerignore) and from Cloud Build uploads (.gcloudignore).
// The key content is never logged.
const fs = require("fs");
const path = require("path");

const KEY_FILE = path.join(__dirname, "serviceAccountKey.json");

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (raw && raw.trim()) {
    let account;
    try {
      account = JSON.parse(raw);
    } catch (e) {
      throw new Error("FIREBASE_SERVICE_ACCOUNT is set but is not valid JSON");
    }
    if (!account || !account.private_key || !account.client_email) {
      throw new Error("FIREBASE_SERVICE_ACCOUNT is missing private_key or client_email");
    }
    return { account, source: "FIREBASE_SERVICE_ACCOUNT env var" };
  }
  if (fs.existsSync(KEY_FILE)) {
    return { account: JSON.parse(fs.readFileSync(KEY_FILE, "utf8")), source: "config/serviceAccountKey.json (local file)" };
  }
  return null;
}

module.exports = { loadServiceAccount };
