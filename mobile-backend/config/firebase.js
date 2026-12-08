const admin = require("firebase-admin");
const { loadServiceAccount } = require("./firebaseCredential");

// QA-065: key from FIREBASE_SERVICE_ACCOUNT (Secret Manager on Cloud Run), local file only as a dev fallback.
// As before, the mobile API still starts without a key, with push notifications disabled.
try {
  const cred = loadServiceAccount();
  if (cred) {
    admin.initializeApp({
      credential: admin.credential.cert(cred.account),
    });
    console.log(`✅ Firebase Admin SDK initialized (project ${cred.account.project_id}, key from ${cred.source}).`);
  } else {
    console.warn("⚠️ Firebase key not found (FIREBASE_SERVICE_ACCOUNT not set, no config/serviceAccountKey.json). Push notifications will be disabled.");
  }
} catch (error) {
  console.error("❌ Firebase initialization error:", error.message);
}

module.exports = admin;
