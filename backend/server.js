/**
 * CivicLens Backend - Express API with MongoDB, JWT auth, and ML-powered issues.
 */

require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const connectDB = require("./config/db.js");
const Issue = require("./models/Issue.js");
const { sendSlaExceededEmail } = require("./utils/mailer.js");
const { predictFromFile } = require("../ml/predictHelper.js");
const authRoutes = require("./routes/auth.js");
const userRoutes = require("./routes/users.js");
const issueRoutes = require("./routes/issues.js");
const communityRoutes = require("./routes/community.js");
const workerRoutes = require("./routes/workers.js");
const statsRoutes = require("./routes/stats.js");
const adminRoutes = require("./routes/admin.js");
const notificationsRoutes = require("./routes/notifications.js");

const app = express();
const PORT = process.env.PORT || 3001;

// Logging
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

// Security headers
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

// Rate limits
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: "Too many attempts; try again later." },
});
const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: "Too many uploads; try again in a minute." },
});
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/signup", authLimiter);
app.use("/api/predict-upload", uploadLimiter);

const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = (file.originalname && path.extname(file.originalname)) || ".jpg";
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /\.(jpe?g|png|gif|webp)$/i.test(file.originalname || "");
    if (allowed) cb(null, true);
    else cb(new Error("Only images (jpg, png, gif, webp) are allowed."));
  },
});

const CATEGORY_MAP = {
  garbage: "Sanitation",
  open_manhole: "Infrastructure",
  potholes: "Roads",
  road_normal: "Normal",
  streetlight_bad: "Streetlight",
  streetlight_good: "Normal",
};

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// Serve uploaded issue images (no auth; filenames are generated)
app.use("/api/uploads", express.static(uploadDir));

// ——— Auth ———
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/community", communityRoutes);
app.use("/api/workers", workerRoutes);
app.use("/api/admin/stats", statsRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationsRoutes);
const chatRoutes = require("./routes/chat.js");
app.use("/api/chat", chatRoutes);

// ——— Predict only (no auth) ———
app.post("/api/predict-upload", upload.single("image"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No image file; use form field 'image'" });
  }
  try {
    const result = await predictFromFile(req.file.path, { topK: 5 });
    const suggestedCategory = CATEGORY_MAP[result.predicted_class] ?? result.predicted_class;
    res.json({
      suggestedCategory,
      confidence: result.confidence,
      predicted_class: result.predicted_class,
      top_k: result.top_k,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Prediction failed" });
  }
});

// ——— Issues (protected) ———
app.use("/api/issues", issueRoutes);

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

function tryListen(port) {
  const basePort = Number(process.env.PORT) || 3001;
  let trying = Number(port) || basePort;
  const maxPort = Math.min(trying + 10, 3010);

  return new Promise((resolve, reject) => {
    function attempt() {
      const server = app.listen(trying, () => {
        const devPortFile = path.join(__dirname, ".dev-port");
        try {
          fs.writeFileSync(devPortFile, String(trying), "utf8");
        } catch (_) {}
        console.log(`CivicLens API running at http://localhost:${trying}`);
        if (trying !== basePort) {
          console.log(`(Port ${basePort} was in use; using ${trying}. Frontend proxy: set VITE_BACKEND_URL=http://localhost:${trying} if needed.)`);
        }
        console.log("Auth: POST /api/auth/signup, /api/auth/login, /api/auth/logout, GET /api/auth/me");
        console.log("Issues: GET/POST /api/issues, PATCH /api/issues/:id, PATCH /api/issues/:id/status (admin), DELETE /api/issues/:id (admin)");

        // Municipal notification service: SLA deadline checker (runs every 15 min)
        const SLA_CHECK_MS = 15 * 60 * 1000;
        setInterval(async () => {
          try {
            const overdue = await Issue.find({
              dueDate: { $lt: new Date(), $ne: null },
              status: { $nin: ["Completed", "Resolved"] },
              slaExceededNotifiedAt: null,
            })
              .populate("reportedBy", "name email emailNotifications")
              .lean();
            for (const issue of overdue) {
              if (issue.reportedBy?.email && issue.reportedBy?.emailNotifications !== false) {
                await sendSlaExceededEmail({
                  to: issue.reportedBy.email,
                  name: issue.reportedBy.name,
                  issueTitle: issue.title,
                  issueId: issue._id.toString(),
                  dueDate: issue.dueDate,
                }).catch(() => {});
              }
              await Issue.updateOne({ _id: issue._id }, { slaExceededNotifiedAt: new Date() });
            }
          } catch (err) {
            console.error("SLA checker error:", err.message);
          }
        }, SLA_CHECK_MS);
        resolve(trying);
      });
      server.on("error", (err) => {
        if (err.code === "EADDRINUSE" && trying < maxPort) {
          server.close(() => {
            trying += 1;
            attempt();
          });
        } else {
          reject(err);
        }
      });
    }
    attempt();
  });
}

connectDB()
  .then(() => tryListen(PORT))
  .catch((err) => {
    console.error("Server failed to start:", err);
    process.exit(1);
  });
