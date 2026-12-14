const multer = require("multer");
const { clientError } = require("../../utils/errorHandler"); // QA-013: wrong file type -> 400 with this message, not 500
const path = require("path");
const fs = require("fs");

// ✅ Upload folder
const UPLOAD_FOLDER = "uploads/profile_pics";

// Create folder if not exists
if (!fs.existsSync(UPLOAD_FOLDER)) {
    fs.mkdirSync(UPLOAD_FOLDER, { recursive: true });
}

// ✅ Storage config
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, UPLOAD_FOLDER);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix =
            Date.now() + "-" + Math.round(Math.random() * 1e9);
        cb(null, "profile-" + uniqueSuffix + path.extname(file.originalname));
    }
});

// ✅ File filter (only images)
const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png/;
    const extname = allowedTypes.test(
        path.extname(file.originalname).toLowerCase()
    );
    const mimetype = allowedTypes.test(file.mimetype);

    if (extname && mimetype) {
        cb(null, true);
    } else {
        cb(clientError("Only images (jpeg, jpg, png) are allowed"));
    }
};

// ✅ Multer upload
const upload = multer({
    storage,
    fileFilter,
    // NEW-12: 5 MB (was 2 MB, too small for an ordinary phone photo sent by app versions that do not resize it)
    limits: { fileSize: 5 * 1024 * 1024 }
});

module.exports = upload;
