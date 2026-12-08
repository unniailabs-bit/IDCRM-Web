const express = require("express");
const router = express.Router();
const { numericIdParams } = require("../../utils/idParams");
numericIdParams(router); // QA-016: ids in the address must be numbers; anything else -> 400, not a database error (500)

// Auth middleware (JWT verify)
const { verifySchoolAdmin } = require("../middleware/authMiddleware");
const ownSchoolParam = require("../middleware/ownSchoolParam"); // QA-060

//Logo upload middleware
const schoolLogoUpload = require("../middleware/schoolLogoUpload");

//Controllers
const {
  createSchoolLogo,
  getSchoolLogo,
  updateSchoolLogo,
  deleteSchoolLogo,
} = require("../controllers/schoolLogoController");

// =======================
// CREATE (POST)
// =======================
router.post(
  "/:school_id/logo",
  verifySchoolAdmin,
  ownSchoolParam,                 
  schoolLogoUpload.single("logo"),   
  createSchoolLogo                   
);


router.get(
  "/:school_id/logo",
  verifySchoolAdmin,
  ownSchoolParam,
  getSchoolLogo
);

router.patch(
  "/:school_id/logo",
  verifySchoolAdmin,
  ownSchoolParam,
  schoolLogoUpload.single("logo"),
  updateSchoolLogo
);


router.delete(
  "/:school_id/logo",
  verifySchoolAdmin,
  ownSchoolParam,
  deleteSchoolLogo
);

module.exports = router;
