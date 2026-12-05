const express = require('express');
const router = express.Router();
const { getApprovedStudentsBySchool } = require('../controllers/publicStudentController');
const { verifySchoolAdmin } = require('../middleware/authMiddleware');

// QA-055: this router used to be fully public.
// - GET /list now requires a school-admin login and always returns the admin's OWN school
//   (it is used only by the school-admin Students and Classes screens).
// - GET /:id (lookup by sequential student id) was removed: it let anyone enumerate every
//   child's personal data. ID-card QR codes use /verify/<form_token> (GET /api/student/:form_token).
router.get('/list', verifySchoolAdmin, getApprovedStudentsBySchool);

module.exports = router;
