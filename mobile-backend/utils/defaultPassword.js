// NEW-24: the shared starting password every new student gets from the production database default.
// Until the cut-off, a login with it works but the app must make the parent choose their own password
// (must_change_password in the login answer, "dpw" in the token). From the cut-off
// (REFUSE_DEFAULT_PASSWORD=1 on the mobile API) a login with it is refused and tokens from such a
// login stop working; the school then sets a password on the website (Reset Student Password).
const DEFAULT_PASSWORDS = ["temporary123"];

// The password typed at login (compared exactly, like the login itself)
function isDefaultPassword(password) {
  return typeof password === "string" && DEFAULT_PASSWORDS.includes(password);
}

// A new password someone wants to set: also refuse spaces / capitals around it
function isDefaultPasswordLike(password) {
  return typeof password === "string" && DEFAULT_PASSWORDS.includes(password.trim().toLowerCase());
}

function defaultPasswordRefused() {
  return process.env.REFUSE_DEFAULT_PASSWORD === "1";
}

// A parent token that must no longer be accepted:
// - from the cut-off, a session that logged in with the starting password ("dpw");
// - tokens issued before PARENT_TOKENS_ISSUED_AFTER (an ISO time): tokens from before this change carry
//   no "dpw", so at the cut-off every parent logs in once more and the starting password is refused then.
function parentSessionEnded(decoded) {
  if (defaultPasswordRefused() && decoded && decoded.dpw) return true;
  const after = Date.parse(process.env.PARENT_TOKENS_ISSUED_AFTER || "");
  if (!Number.isNaN(after) && decoded && typeof decoded.iat === "number" && decoded.iat * 1000 < after) return true;
  return false;
}

const DEFAULT_PASSWORD_REFUSED_MESSAGE =
  "This starting password no longer works. Please ask your school to set a new password for you.";
const DEFAULT_PASSWORD_SESSION_ENDED_MESSAGE =
  "For your safety, please log in again with the password your school gave you.";
const DEFAULT_PASSWORD_NOT_ALLOWED_MESSAGE =
  "This is the shared starting password. Please choose a different password.";

module.exports = {
  isDefaultPassword,
  isDefaultPasswordLike,
  defaultPasswordRefused,
  parentSessionEnded,
  DEFAULT_PASSWORD_REFUSED_MESSAGE,
  DEFAULT_PASSWORD_SESSION_ENDED_MESSAGE,
  DEFAULT_PASSWORD_NOT_ALLOWED_MESSAGE,
};
