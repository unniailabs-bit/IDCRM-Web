const express = require("express");
const router = express.Router();
const { renameSubjectForSchool } = require("../controllers/schoolSubjectController");
const { verifySchoolAdmin } = require("../middleware/authMiddleware");

// NEW-04: POST /api/school/subjects/rename { from, to } - only this school's teachers change
router.post("/rename", verifySchoolAdmin, renameSubjectForSchool);

module.exports = router;
