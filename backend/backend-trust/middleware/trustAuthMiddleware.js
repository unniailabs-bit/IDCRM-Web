const jwt = require('jsonwebtoken');
const sequelize = require('../../config/db');
const { QueryTypes } = require('sequelize');

// QA-010: every portal's tokens share one secret, so a valid signature plus an
// `id` that happens to match a trust row is not proof of a trust login.
// Require role === 'trust' AND an existing trust. No hard-coded fallback secret.
const verifyTrustAuth = async (req, res, next) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.error('JWT_SECRET is not set; refusing to verify tokens');
    return res.status(500).json({ success: false, message: 'Server authentication is not configured' });
  }

  // Get token from Authorization header (format: "Bearer <token>") - case-insensitive check
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader) {
    return res.status(401).json({ success: false, message: 'Access denied: No token provided' });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ success: false, message: 'Access denied: Invalid token format' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, secret);
  } catch (err) {
    console.error('Trust Auth Error:', err.message);
    return res.status(401).json({ success: false, message: 'Unauthorized: Invalid or expired token' });
  }

  if (decoded.role !== 'trust') {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }

  try {
    // Check the trust still exists in DB (controllers scope by req.user.id)
    const trust = await sequelize.query(
      `SELECT id FROM trusts WHERE id = :id`,
      { replacements: { id: decoded.id }, type: QueryTypes.SELECT }
    );

    if (!trust || trust.length === 0) {
      return res.status(403).json({ success: false, message: 'Invalid or unauthorized trust account' });
    }
  } catch (err) {
    console.error('Trust Auth DB Error:', err.message);
    return res.status(500).json({ success: false, message: 'Server error' });
  }

  req.user = decoded;
  next();
};

module.exports = { verifyTrustAuth };
