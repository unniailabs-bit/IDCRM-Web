const multer = require("multer");
const path = require("path");
const { allowExtensions, IMAGES, PDF } = require("../../middleware/uploadTypes");

const storage = multer.diskStorage({
  destination: "uploads/helpdesk",
  filename: (req, file, cb) => {
    // QA-058: never use the raw original name (could contain "../" or odd characters)
    const base = path.basename(file.originalname || "file").replace(/[^A-Za-z0-9._-]/g, "_");
    cb(null, Date.now() + "-" + base);
  }
});

module.exports = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: allowExtensions([...IMAGES, ...PDF]), // QA-058
});
