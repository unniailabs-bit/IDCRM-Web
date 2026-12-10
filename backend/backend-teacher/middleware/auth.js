const jwt = require('jsonwebtoken');
require('dotenv').config();

const verifyTeacher = (req, res, next) => {
  try {
    // Get token from Authorization header (case-insensitive check)
    const authHeader = req.headers.authorization || req.headers.Authorization;

    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'No token provided in Authorization header'
      });
    }

    // Authorization: Bearer <token>
    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Token missing in Authorization header'
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== 'teacher') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Not a teacher'
      });
    }

    // Attach user info from JWT to req.user.
    // QA-007: teacher ids are BIGINT and are now read from the database as numbers. Tokens issued before
    // that carry the id as text ("4"), so turn an all-digit text id into a number; strict comparisons
    // such as form.teacher_id !== req.user.id keep working for teachers who are already logged in.
    const toId = (v) => (typeof v === 'string' && /^[0-9]+$/.test(v) && Number.isSafeInteger(Number(v)) ? Number(v) : v);
    req.user = {
      id: toId(decoded.id),
      name: decoded.name,
      email: decoded.email,           // optional, if included in JWT
      role: decoded.role,
      school_id: decoded.school_id || null,
      class_id: decoded.class_id || null,
      division_id: decoded.division_id || null
    };

    next(); // ✅ pass control to next middleware or route handler
  } catch (err) {
    console.error('JWT verification error:', err.message);
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token'
    });
  }
};

module.exports = { verifyTeacher };
