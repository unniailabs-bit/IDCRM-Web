const express = require("express");
const router = express.Router();
const parentController = require("../controllers/parentController");
const parentAuth = require("../middleware/parentAuth");
const adminAuth = require("../middleware/adminAuth");
const { loginGuard, byPhone } = require("../../utils/loginGuard"); // QA-061

// POST /api/parent/login
router.post("/login", loginGuard(byPhone), parentController.parentLogin);

// QA-057: POST /api/parent/refresh-token removed (renewed any ever-valid token of any role; unused by the apps)

router.get("/linked-students", parentAuth, parentController.getLinkedStudents);
router.post("/switch-student", parentAuth, parentController.switchStudent);

router.get("/dashboard", parentAuth, parentController.getParentDashboard);

// Update parent profile
router.patch("/profile", parentAuth, parentController.updateParentProfile);

// Diagnostic: check login state for a phone number (requires ADMIN_SECRET)
router.get("/debug-login", adminAuth, parentController.debugLogin);

// Admin: force-reset password for a phone number (requires ADMIN_SECRET)
router.post("/admin-reset-password", adminAuth, parentController.adminResetPassword);

module.exports = router;
