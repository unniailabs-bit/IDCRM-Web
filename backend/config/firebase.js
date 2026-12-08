const admin = require("firebase-admin");
const { loadServiceAccount } = require("./firebaseCredential");

// QA-065: key from FIREBASE_SERVICE_ACCOUNT (Secret Manager on Cloud Run), local file only as a dev fallback.
// As before, the main API refuses to start without a key, so a missing secret is noticed at deploy time.
const cred = loadServiceAccount();
if (!cred) {
    throw new Error("Firebase Admin key missing: set FIREBASE_SERVICE_ACCOUNT (Cloud Run: from Secret Manager) or, locally, add config/serviceAccountKey.json");
}

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(cred.account)
    });
    console.log(`Firebase Admin initialised (project ${cred.account.project_id}, key from ${cred.source})`);
}

module.exports = admin;
