const express = require('express');
const router = express.Router();
const { numericIdParams } = require('../../utils/idParams');
numericIdParams(router); // QA-016: ids in the address must be numbers; anything else -> 400, not a database error (500)
const { addStudent, getStudents } = require('../controllers/studentController');
const { verifySchoolAdmin } = require('../middleware/authMiddleware'); // Or verifySchoolAdmin later
const ownSchoolParam = require('../middleware/ownSchoolParam'); // QA-060

// Add a new student
router.post('/create', verifySchoolAdmin, addStudent);

// Get all students of a school
router.get('/school/:school_id', verifySchoolAdmin, ownSchoolParam, getStudents);

module.exports = router;
