const express = require("express");
const router = express.Router();
const { numericIdParams } = require("../../utils/idParams");
numericIdParams(router); // QA-016: ids in the address must be numbers; anything else -> 400, not a database error (500)

const { verifySchoolAdmin } = require("../middleware/authMiddleware");
const ownSchoolParam = require("../middleware/ownSchoolParam"); // QA-060
const principalSignUpload = require("../middleware/principalSignUpload");

const {
  createPrincipalSign,
  getPrincipalSign,
  updatePrincipalSign,
  deletePrincipalSign,
} = require("../controllers/principalSignController");

router.post(
  "/:school_id/principal-sign",
  verifySchoolAdmin,
  ownSchoolParam,
  principalSignUpload.single("principal_sign"),
  createPrincipalSign
);

router.get(
  "/:school_id/principal-sign",
  verifySchoolAdmin,
  ownSchoolParam,
  getPrincipalSign
);

router.patch(
  "/:school_id/principal-sign",
  verifySchoolAdmin,
  ownSchoolParam,
  principalSignUpload.single("principal_sign"),
  updatePrincipalSign
);

router.delete(
  "/:school_id/principal-sign",
  verifySchoolAdmin,
  ownSchoolParam,
  deletePrincipalSign
);

module.exports = router;
