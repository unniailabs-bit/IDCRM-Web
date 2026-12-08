const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { allowExtensions, IMAGES, PDF } = require("../../middleware/uploadTypes");

// Make sure folder exists
const dir = "uploads/certificates";
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

module.exports = multer({ storage, fileFilter: allowExtensions([...IMAGES, ...PDF]) }); // QA-058
