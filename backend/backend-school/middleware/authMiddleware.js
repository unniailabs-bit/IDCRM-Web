const jwt = require('jsonwebtoken');
require('dotenv').config();

// Middleware to verify School Admin token
// QA-011: teacher (web + mobile) and parent tokens also carry `school_id` and are
// signed with the same secret, so `school_id` alone is not proof of a school-admin
// login. Require role === 'school' as well.
const verifySchoolAdmin = (req, res, next) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.error('JWT_SECRET is not set; refusing to verify tokens');
    return res.status(500).json({ success: false, message: 'Server authentication is not configured' });
  }

  // Get token from Authorization header (check both lowercase and capitalized)
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  if (!authHeader) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }

  // Token format: "Bearer <token>"
  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ success: false, message: 'Token missing' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, secret);
  } catch (err) {
    console.error('JWT verification error:', err.message);
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }

  // Check if school_id exists in token
  if (!decoded.school_id) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: School information not found in token.',
    });
  }

  // Only school-admin logins may use school-admin endpoints
  if (decoded.role !== 'school') {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }

  // Attach user info to req
  req.user = {
    id: decoded.id,
    email: decoded.email,
    role: decoded.role,
    school_id: decoded.school_id, // ensure school_id is available for controllers
  };

  next();
};

module.exports = { verifySchoolAdmin };
