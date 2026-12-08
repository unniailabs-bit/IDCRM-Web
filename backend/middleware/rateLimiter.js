// ------------------- Login brute-force protection (QA-061) -------------------
// Counts wrong passwords per account (email) and per address; see utils/loginGuard.js.
// Used on the school, super-admin, teacher and trust logins and the teacher select-profile step.
const { loginGuard, byEmail } = require("../utils/loginGuard");
const loginLimiter = loginGuard(byEmail);

// ------------------- Public API Rate Limiter -------------------
// Rate limiting disabled by user request
const publicApiLimiter = (req, res, next) => next();

// ------------------- General API Rate Limiter -------------------
// Rate limiting disabled by user request
const generalApiLimiter = (req, res, next) => next();

module.exports = {
    loginLimiter,
    publicApiLimiter,
    generalApiLimiter,
};
