const express = require('express');
const router = express.Router();
const { numericIdParams } = require('../../utils/idParams');
numericIdParams(router); // QA-016: ids in the address must be numbers; anything else -> 400, not a database error (500)
const { getAllSubjects, createSubject, updateSubject } = require('../controllers/subjectController');
const { verifySuperAdmin, verifyRoles } = require('../middleware/authMiddleware');

// Subjects are one global list shared by all schools (QA-008, option A):
// super, trust and school admins may view and add; only super admins may
// rename, because a rename changes teachers' subjects in every school.
const subjectEditors = verifyRoles('superadmin', 'trust', 'school');

// ---------------- Get All Subjects ----------------
router.get('/all', subjectEditors, getAllSubjects);

// ---------------- Create New Subject ----------------
router.post('/create', subjectEditors, createSubject);

// ---------------- Update Subject Name (Super Admin only) ----------------
router.patch('/:id', verifySuperAdmin, updateSubject);

module.exports = router;

