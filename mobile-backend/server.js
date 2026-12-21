// QA-030: created_at/updated_at are TIMESTAMP WITHOUT TIME ZONE and are read in this process's time zone.
// Production (Cloud Run) runs in UTC; fix the process to UTC so a server started anywhere else (e.g. a laptop
// in India time) returns the same times. Keep this the first line, before anything uses dates.
process.env.TZ = 'UTC';

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const fs = require("fs");

const path = require("path");
const { startAutoDeleteCleanup } = require("./utils/autoDeleteCleanup");

dotenv.config();

const app = express();
// QA-051: student photo files are on the main API (MEDIA_STORAGE_URL); saved "/uploads/..." values are sent as
// full addresses of the main API (utils/mediaUrls.js)
app.set("json replacer", require("./utils/mediaUrls").mediaJsonReplacer(() => process.env.MEDIA_STORAGE_URL || process.env.MAIN_BACKEND_URL));
require("./utils/mediaUrls").warnIfLocalAddresses(["BACKEND_URL", "MEDIA_STORAGE_URL"]); // QA-063
// QA-072: gzip text replies (JSON, HTML, CSS, JS) over 1 KB when the client accepts it; images, PDFs and video
// are already compressed and are sent as they are (the default filter only compresses compressible types)
app.use(require("compression")({ threshold: 1024 }));
const { notFound, errorHandler } = require("./utils/errorHandler"); // QA-013

// Trust proxy for correct protocol detection (HTTP/HTTPS) behind load balancers.
// QA-061: exactly one hop (Cloud Run), so req.ip is the real client and cannot be faked with X-Forwarded-For
app.set("trust proxy", 1);
// QA-062: no "X-Powered-By: Express"; security headers on every response
app.disable("x-powered-by");
app.use(require("./utils/securityHeaders").securityHeaders);

// Middlewares
// QA-062: only the website's own addresses (was "*"); the app sends no Origin, so it is not affected
const { isAllowedOrigin } = require("./utils/corsOrigins");
app.use(cors({ origin: (origin, callback) => callback(null, !origin || isAllowedOrigin(origin)) }));
// QA-025: res.errorStatus(code): real status codes for app 1.0.7+ (header X-Api-Errors: http), HTTP 200 for older apps
app.use(require("./utils/appErrorStatus").appErrorStatus);
app.use(express.json());

// Serve static files from 'uploads' directory with fallback support
// QA-058: only files inside these folders; nosniff + CSP; non-media files download
const { serveUpload } = require("./utils/serveUpload");
app.use("/uploads", serveUpload([
  path.join(__dirname, "uploads"),
  path.join(__dirname, "backend-teacher/uploads"), // fallback: backend-teacher/uploads
  // Web Backend (IDCRM Credit) uploads folder, so the app can read the website's images (IDCRM_UPLOADS_PATH on the live server)
  process.env.IDCRM_UPLOADS_PATH || path.join(__dirname, "../backend/uploads"),
]));

// NEW-37: chat photos/files, only with a signed link from the chat history (the chat folder is not public)
app.get("/api/chat-files/:id/:name", require("./utils/chatFiles").serveChatFile);

// 👉 Direct auth route import

const authroutes = require('./backend-teacher/routes/authroutes');
const homeworkRoutes = require("./backend-teacher/routes/homeworkRoutes");
const materialRoutes = require("./backend-teacher/routes/materialRoutes");
const formLinkRoutes = require('./backend-teacher/routes/formLinkRoutes');
const teacherStudentFormsRoutes = require('./backend-teacher/routes/teacherStudentFormsRoutes');
const attendanceRoutes = require('./backend-teacher/routes/attendanceRoutes');
const attendanceSummaryRoutes = require("./backend-teacher/routes/attendanceSummaryRoutes");
const mcqRoutes = require("./backend-teacher/routes/mcqRoutes");
const subjectRoutes = require("./backend-teacher/routes/subjectRoutes");
const parentRoutes = require("./backend-parent/routes/parentRoutes");
const mcqparentRoutes = require("./backend-parent/routes/mcqparentRoutes");
const StudentattendanceRoutes = require("./backend-parent/routes/StudentattendanceRoutes");
const studentMaterialRoutes = require("./backend-parent/routes/studentMaterialRoutes");
const studentMcqPracticeRoutes = require("./backend-parent/routes/studentMcqPracticeRoutes");
const studentMessageRoutes = require("./backend-parent/routes/studentMessageRoutes");
const teacherMessageRoutes = require("./backend-teacher/routes/teacherMessageRoutes");
const teacherStoryRoutes = require("./backend-teacher/routes/teacherStoryRoutes");
const studentStoryRoutes = require("./backend-parent/routes/studentStoryRoutes");
const QrcodeRoutes = require("./backend-parent/routes/QrcodeRoutes");
const eventGalleryRoutes = require("./backend-teacher/routes/eventGalleryRoutes");
const teacherCertificatesRoutes = require("./backend-teacher/routes/teacherCertificatesRoutes");
const teacherAwardsRoutes = require("./backend-teacher/routes/teacherAwardsRoutes");
const certificateRoutes = require("./backend-parent/routes/certificateRoutes");
const studentAwardRoutes = require("./backend-parent/routes/studentAwardRoutes");
const studentEventRoutes = require("./backend-parent/routes/studentEventRoutes");
const studentAppointmentRoutes = require("./backend-parent/routes/studentAppointmentRoutes");
const helpdeskRoutes = require("./backend-parent/routes/helpdeskRoutes");
const teacherTimetableRoutes = require("./backend-teacher/routes/teacherTimetableRoutes");
const studentExamRoutes = require("./backend-parent/routes/studentExamRoutes");
const studentNotificationRoutes = require("./backend-parent/routes/studentNotificationRoutes");
const studentFeeRoutes = require("./backend-parent/routes/studentFeeRoutes");
const teacherNotificationRoutes = require("./backend-teacher/routes/notificationRoutes");
const schoolCalendarRoutes = require("./backend-teacher/routes/schoolCalendarRoutes");
const schoolCalendarParentRoutes = require("./backend-parent/routes/schoolCalendarRoutes");
const schoolTimetableRoutes = require("./backend-teacher/routes/schoolTimetableRoutes");
const studentSchoolTimetableRoutes = require("./backend-parent/routes/studentSchoolTimetableRoutes");
const teacherFcmRoutes = require("./backend-teacher/routes/fcmRoutes");
const parentFcmRoutes = require("./backend-parent/routes/fcmRoutes");

// Direct mount
app.use("/api/teacher/auth", authroutes);
app.use('/api/teacher/upload', homeworkRoutes);
app.use('/api/teacher/', materialRoutes)
app.use('/api/form-links', formLinkRoutes);
app.use('/api/teacher/student-forms', teacherStudentFormsRoutes);
app.use('/api/teacher', attendanceRoutes);
app.use("/api/teacher", attendanceSummaryRoutes);
app.use("/api/teacher", mcqRoutes);
app.use("/api/teacher", subjectRoutes);
app.use("/api/parent/", parentRoutes);
app.use("/api/parent/", mcqparentRoutes);
app.use("/api/parent/", StudentattendanceRoutes);
app.use("/api/parent/", studentMaterialRoutes);
app.use("/api/student/", studentMcqPracticeRoutes);
app.use("/api/student/", studentMessageRoutes);
app.use("/api/teacher/", teacherMessageRoutes);
app.use("/api/teacher/", teacherStoryRoutes);
app.use("/api/student/", helpdeskRoutes);
app.use("/api/student", studentStoryRoutes);
app.use("/api/student", QrcodeRoutes);
app.use("/api/teacher/", eventGalleryRoutes);
app.use("/api/teacher/", teacherCertificatesRoutes);
app.use("/api/teacher/", teacherAwardsRoutes);
app.use("/api/parent/", certificateRoutes);
app.use("/api/parent/", studentAwardRoutes);
app.use("/api/parent/", studentEventRoutes);
app.use("/api/parent/appointments", studentAppointmentRoutes);
app.use("/api/teacher/", teacherTimetableRoutes);
app.use("/api/parent/", studentExamRoutes);
app.use("/api/parent/", studentNotificationRoutes);
app.use("/api/parent/", studentFeeRoutes);
app.use("/api/teacher/", teacherNotificationRoutes);
app.use("/api/teacher/", schoolCalendarRoutes);
app.use("/api/parent/", schoolCalendarParentRoutes);
app.use("/api/teacher/", schoolTimetableRoutes);
app.use("/api/parent/", studentSchoolTimetableRoutes);
app.use("/api/teacher/fcm", teacherFcmRoutes);
app.use("/api/parent/fcm", parentFcmRoutes);


// Health check
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Teacher backend running 🚀"
  });
});

// QA-013: JSON for unknown addresses and for every error no route handled (must stay after all routes)
app.use(notFound);
app.use(errorHandler);

// Server start
const PORT = process.env.PORT || 5000;

async function ensureParentAccountSchema() {
  try {
    const sequelize = require("./config/db");
    const ddlPath = path.join(
      __dirname,
      "../backend/migrations/create-parent-accounts.sql",
    );
    if (fs.existsSync(ddlPath)) {
      const ddl = fs.readFileSync(ddlPath, "utf8");
      await sequelize.query(ddl);
      console.log("✅ Parent account schema ready");
    }
  } catch (error) {
    console.warn("⚠️ Parent account schema ensure skipped:", error.original?.message || error.message || error);
  }
}

// Apply pending migrations/*.js so deployed code never runs against an outdated schema
async function applyMigrations() {
  try {
    const { runMigrations } = require("./migrations/run");
    await runMigrations();
    console.log("✅ Database migrations up to date");
  } catch (error) {
    // Keep serving other features; the failing migration will retry on next start
    console.error("❌ Database migrations failed:", error.original?.message || error.message || error);
  }
}

ensureParentAccountSchema().then(applyMigrations).finally(() => {
  startAutoDeleteCleanup();
  app.listen(PORT, () => {
    console.log(`✅ Server running on port ${PORT}`);
  });
});
