const express = require("express");
const router = express.Router();
const parentAuth = require("../middleware/parentAuth");
const helpdeskController = require("../controllers/studentHelpdeskController");
const upload = require("../middleware/helpdeskUpload");
const { withUploadErrors } = require("../../middleware/uploadTypes");

// Student → Raise Ticket
router.post(
  "/raise-ticket",
  parentAuth ,
  withUploadErrors(upload.single("attachment")), // QA-058
  helpdeskController.raiseTicket
);

// Student → Get My Tickets
router.get(
  "/my-tickets",
  parentAuth,
  helpdeskController.getMyTickets
);

module.exports = router;
