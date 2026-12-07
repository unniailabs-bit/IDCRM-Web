// QA-052: password hashing/checking for the whole API.
// Native `bcrypt` runs the work on libuv's thread pool, so a burst of logins no longer blocks every
// other request on Node's single event-loop thread (bcryptjs is pure JS and runs on that thread).
// Hashes are standard bcrypt ($2a$/$2b$), so passwords stored by bcryptjs keep working, and vice versa.
// If the native module cannot load (e.g. a platform without a prebuilt binary), fall back to bcryptjs
// so logins never break because of this.
let impl;
let native = false;
try {
  impl = require("bcrypt");
  native = true;
} catch (err) {
  impl = require("bcryptjs");
  console.warn("[password] native bcrypt unavailable, using bcryptjs:", err.message);
}

module.exports = {
  hash: (plain, rounds) => impl.hash(plain, rounds),
  compare: (plain, hashed) => impl.compare(plain, hashed),
  native,
};
