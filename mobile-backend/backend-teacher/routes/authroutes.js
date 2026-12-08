const express = require("express");
const { loginGuard, byPhone } = require("../../utils/loginGuard"); // QA-061
const router = express.Router();
const {
  teacherLogin,
  unifiedLogin,
  selectProfile,
  requestPasswordReset,
  verifyOtpAndResetPassword,
  updateProfile,
} = require("../controllers/authcontroller");
const teacherAuth = require("../middleware/authmiddleware");
const upload = require("../middleware/uploadProfilePic");

router.post("/login", loginGuard(byPhone), teacherLogin); // QA-061
router.post("/unified-login", loginGuard(byPhone), unifiedLogin); // QA-061
router.post("/select-profile", selectProfile);

// Update Profile
router.patch("/update-profile", teacherAuth, upload.single("profile_pic"), updateProfile);

// Password Reset
router.post("/request-reset", requestPasswordReset);
router.post("/verify-otp", verifyOtpAndResetPassword);

module.exports = router;
