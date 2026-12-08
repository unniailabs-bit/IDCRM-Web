const express = require('express');
const router = express.Router();
const { numericIdParams } = require('../../utils/idParams');
numericIdParams(router); // QA-016: ids in the address must be numbers; anything else -> 400, not a database error (500)
const { getAllSubjects, createSubject, updateSubject } = require('../controllers/subjectController');
const { verifyTrustAuth } = require('../middleware/trustAuthMiddleware');
const { verifySuperAdmin } = require('../../backend-superadmin/middleware/authMiddleware');

// ---------------- Get All Subjects ----------------
router.get('/all', verifyTrustAuth, getAllSubjects);

// ---------------- Create New Subject ----------------
router.post('/create', verifyTrustAuth, createSubject);

// ---------------- Update Subject Name ----------------
// Super admin only: subjects are global and a rename affects every school (QA-008 / NEW-04).
router.patch('/:id', verifySuperAdmin, updateSubject);

module.exports = router;

