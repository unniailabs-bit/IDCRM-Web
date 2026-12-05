const jwt = require('jsonwebtoken');
require('dotenv').config();

// ---------------- Token Verification Helpers ----------------
// QA-008: tokens from every portal (superadmin, trust, school, teacher, parent)
// are signed with the same secret, so a valid signature alone proves nothing
// about who the caller is. Every protected route must also check `role`.
// NEW-02: no hard-coded fallback secret; fail closed if JWT_SECRET is missing.

const decodeBearer = (req, res) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.error('JWT_SECRET is not set; refusing to verify tokens');
    res.status(500).json({ success: false, message: 'Server authentication is not configured' });
    return null;
  }

  // 1️⃣ Get token from Authorization header
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader) {
    res.status(401).json({ success: false, message: 'Authorization header missing' });
    return null;
  }

  // 2️⃣ Token format: "Bearer <token>"
  const token = authHeader.split(' ')[1];
  if (!token) {
    res.status(401).json({ success: false, message: 'Token missing from header' });
    return null;
  }

  // 3️⃣ Verify signature and expiry
  try {
    return jwt.verify(token, secret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      res.status(401).json({ success: false, message: 'Session expired. Please log in again.' });
    } else {
      res.status(401).json({ success: false, message: 'Invalid token' });
    }
    return null;
  }
};

// Allow only tokens whose `role` claim is one of `roles`.
const verifyRoles = (...roles) => (req, res, next) => {
  const decoded = decodeBearer(req, res);
  if (!decoded) return;

  if (!roles.includes(decoded.role)) {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }

  // 4️⃣ Attach decoded user info to request
  req.user = decoded; // contains id, role, email, etc.
  next();
};

// ---------------- Super Admin Token Verification Middleware ----------------
const verifySuperAdmin = verifyRoles('superadmin');

module.exports = { verifySuperAdmin, verifyRoles };
