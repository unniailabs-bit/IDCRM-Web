const express = require("express");
const router = express.Router();
const studentAuth = require("../middleware/studentAuth");
const { chatUpload } = require("../../utils/chatFiles"); // NEW-37
const {
  getTeachersForStudent,
  sendMessageToTeacher,
  getChatHistory,
  getReceivedMessages
} = require("../controllers/studentMessageController");

// Get teachers for student
router.get("/messages/teachers", studentAuth, getTeachersForStudent);

// Get messages received from teachers
router.get("/messages/received", studentAuth, getReceivedMessages);

// Send message to teacher (NEW-37: JSON text, or multipart with an optional "file" and "message" caption)
router.post("/messages/send", studentAuth, chatUpload, sendMessageToTeacher);

// Get chat history with a teacher
router.get("/messages/history", studentAuth, getChatHistory);

module.exports = router;
