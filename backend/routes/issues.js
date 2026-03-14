const express = require("express");
const path = require("path");
const multer = require("multer");
const { body, query } = require("express-validator");
const Issue = require("../models/Issue.js");
const { protect, restrictTo } = require("../middleware/auth.js");
const { handleValidation } = require("../middleware/validate.js");
const { predictFromFile } = require("../../ml/predictHelper.js");
const { sendIssueRegisteredEmail, sendIssueResolvedEmail, sendIssueAssignedEmail, sendIssueAssignedToWorkerEmail, sendIssueCompletedEmail } = require("../utils/mailer.js");
const User = require("../models/User.js");
const Notification = require("../models/Notification.js");
const commentsRouter = require("./comments.js");

const router = express.Router();

const CATEGORY_MAP = {
  garbage: "Sanitation",
  open_manhole: "Infrastructure",
  potholes: "Roads",
  road_normal: "Normal",
  streetlight_bad: "Streetlight",
  streetlight_good: "Normal",
};

const uploadDir = path.join(__dirname, "..", "uploads");
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = (file.originalname && path.extname(file.originalname)) || ".jpg";
    cb(null, `issue-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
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

const VALID_CATEGORIES = ["Sanitation", "Roads", "Infrastructure", "Streetlight", "Normal", "Other"];
const VALID_STATUSES = ["New", "Assigned", "In Progress", "Pending", "Completed", "Resolved"];
const VALID_PRIORITIES = ["Low", "Medium", "High", "Urgent"];
// Image class severity for AI priority fusion (higher = more severe)
const IMAGE_SEVERITY = {
  garbage: 0.7,
  open_manhole: 0.95,
  potholes: 0.85,
  road_normal: 0.2,
  streetlight_bad: 0.6,
  streetlight_good: 0.2,
};
const PRIORITY_ORDER = { Low: 1, Medium: 2, High: 3, Urgent: 4 };

const createIssueValidations = [
  body("title").trim().notEmpty().withMessage("Title is required").isLength({ max: 200 }).withMessage("Title too long"),
  body("description").trim().notEmpty().withMessage("Description is required").isLength({ max: 5000 }).withMessage("Description too long"),
  body("category").optional({ values: "falsy" }).trim().isIn(VALID_CATEGORIES).withMessage("Invalid category"),
  body("location").optional().trim().isLength({ max: 1000 }).withMessage("Location too long"),
  body("locationArea").optional().trim().isLength({ max: 200 }).withMessage("Area too long"),
  body("locationLandmark").optional().trim().isLength({ max: 200 }).withMessage("Landmark too long"),
  body("locationPincode").optional().trim().isLength({ max: 20 }).withMessage("Pincode too long"),
  body("locationDistrict").optional().trim().isLength({ max: 200 }).withMessage("District too long"),
  body("locationExactDetails").optional().trim().isLength({ max: 500 }).withMessage("Exact details too long"),
  body("latitude").optional().isFloat({ min: -90, max: 90 }).toFloat().withMessage("Invalid latitude"),
  body("longitude").optional().isFloat({ min: -180, max: 180 }).toFloat().withMessage("Invalid longitude"),
];

const updateIssueValidations = [
  body("title").optional().trim().notEmpty().withMessage("Title cannot be empty").isLength({ max: 200 }).withMessage("Title too long"),
  body("description").optional().trim().notEmpty().withMessage("Description cannot be empty").isLength({ max: 5000 }).withMessage("Description too long"),
  body("category").optional().trim().isIn(VALID_CATEGORIES).withMessage("Invalid category"),
  body("location").optional().trim().isLength({ max: 1000 }).withMessage("Location too long"),
  body("locationArea").optional().trim().isLength({ max: 200 }).withMessage("Area too long"),
  body("locationLandmark").optional().trim().isLength({ max: 200 }).withMessage("Landmark too long"),
  body("locationPincode").optional().trim().isLength({ max: 20 }).withMessage("Pincode too long"),
  body("locationDistrict").optional().trim().isLength({ max: 200 }).withMessage("District too long"),
  body("locationExactDetails").optional().trim().isLength({ max: 500 }).withMessage("Exact details too long"),
  body("latitude").optional().isFloat({ min: -90, max: 90 }).toFloat().withMessage("Invalid latitude"),
  body("longitude").optional().isFloat({ min: -180, max: 180 }).toFloat().withMessage("Invalid longitude"),
];

function buildLocationString(body) {
  const parts = [];
  if (body.locationArea) parts.push(body.locationArea);
  if (body.locationLandmark) parts.push(body.locationLandmark);
  if (body.locationDistrict) parts.push(body.locationDistrict);
  if (body.locationPincode) parts.push(`Pincode: ${body.locationPincode}`);
  if (body.locationExactDetails) parts.push(`Exact: ${body.locationExactDetails}`);
  return parts.join(", ");
}

/** Infer priority from title + description (keyword-based). Used on create so admin sees issues by priority. */
function inferPriorityFromText(title, description) {
  const text = `${title || ""} ${description || ""}`.toLowerCase();
  const urgent = /\b(emergency|urgent|critical|immediate|danger|collapse|flood|fire|accident|injury|blocked\s*road|no\s*water|sewage\s*overflow|gas\s*leak|electrocution|सड़क\s*बंद|आपातकाल|तत्काल|जलभराव|आग)\b/i;
  const high = /\b(broken|severe|serious|dangerous|risk|leaking|overflow|पोथोल|टूटी|गंभीर|खराब)\b/i;
  const low = /\b(minor|small|cosmic|cosmetic|छोटा|मामूली)\b/i;
  if (urgent.test(text)) return "Urgent";
  if (high.test(text)) return "High";
  if (low.test(text)) return "Low";
  return "Medium";
}

/** Text priority to 0–1 score for fusion with image severity. */
function textPriorityToScore(priority) {
  const map = { Urgent: 1, High: 0.75, Medium: 0.5, Low: 0.25 };
  return map[priority] ?? 0.5;
}

/** Compute AI priority score (0–1) from text + optional image prediction. Fusion: 0.6*text + 0.4*image. */
function computePriorityScore(textPriority, imageClass, imageConfidence) {
  const textScore = textPriorityToScore(textPriority);
  if (!imageClass || imageConfidence == null) return textScore;
  const imageSeverity = IMAGE_SEVERITY[imageClass] ?? 0.5;
  const imageScore = imageSeverity * (imageConfidence || 0.5);
  return Math.min(1, 0.6 * textScore + 0.4 * imageScore);
}

const updatePriorityValidations = [
  body("priority").notEmpty().withMessage("Priority is required").isIn(VALID_PRIORITIES).withMessage("Priority must be Low, Medium, High, or Urgent"),
];

const updateStatusValidations = [
  body("status").notEmpty().withMessage("Status is required").isIn(VALID_STATUSES).withMessage("Status must be one of: New, Assigned, In Progress, Pending, Completed, Resolved"),
];

const listIssuesValidations = [
  query("status").optional().isIn(VALID_STATUSES).withMessage("Invalid status filter"),
  query("category").optional().isIn(VALID_CATEGORIES).withMessage("Invalid category filter"),
  query("priority").optional().isIn(VALID_PRIORITIES).withMessage("Invalid priority filter"),
  query("q").optional().trim().isLength({ max: 200 }).withMessage("Search too long"),
  query("page").optional().isInt({ min: 1 }).toInt().withMessage("Page must be a positive integer"),
  query("limit").optional().isInt({ min: 1, max: 100 }).toInt().withMessage("Limit must be between 1 and 100"),
];

function withImageUrl(issue) {
  if (!issue) return issue;
  const out = { ...issue };
  out.imageUrl = issue.imagePath ? `/api/uploads/${path.basename(issue.imagePath)}` : null;
  if (issue.completionProof?.imagePath) {
    out.completionProofUrl = `/api/uploads/${path.basename(issue.completionProof.imagePath)}`;
  }
  delete out.imagePath;
  return out;
}

// GET /api/issues — list (citizen: own; admin: all; worker: assigned to me), paginated; admin sorted by priority then date
router.get("/", protect, listIssuesValidations, handleValidation, async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === "admin") filter = {};
    else if (req.user.role === "worker") filter = { assignedTo: req.user._id };
    else filter = { reportedBy: req.user._id };
    const { status, category, priority, q, page = 1, limit = 20 } = req.query;
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (priority) filter.priority = priority;
    if (q && q.trim()) filter.$or = [{ title: { $regex: q.trim(), $options: "i" } }, { description: { $regex: q.trim(), $options: "i" } }, { location: { $regex: q.trim(), $options: "i" } }, { locationArea: { $regex: q.trim(), $options: "i" } }];

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const sort = req.user.role === "admin" ? { priorityOrder: -1, createdAt: -1 } : { createdAt: -1 };

    const [total, issues] = await Promise.all([
      Issue.countDocuments(filter),
      Issue.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limitNum)
        .populate("reportedBy", "name email")
        .populate("assignedTo", "name email")
        .lean(),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    res.json({
      issues: issues.map(withImageUrl),
      total,
      page: pageNum,
      limit: limitNum,
      totalPages,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/issues/duplicate-check — suggest similar issues (title/location) before submit; query: title, locationArea, latitude, longitude
router.get("/duplicate-check", protect, async (req, res) => {
  try {
    const { title, locationArea, latitude, longitude } = req.query;
    if (!title && !locationArea) return res.json({ similar: [] });
    const filter = { status: { $nin: ["Completed", "Resolved"] } };
    const or = [];
    if (title && title.trim()) or.push({ title: { $regex: title.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").substring(0, 50), $options: "i" } });
    if (locationArea && locationArea.trim()) or.push({ locationArea: { $regex: locationArea.trim(), $options: "i" } }, { location: { $regex: locationArea.trim(), $options: "i" } });
    if (or.length) filter.$or = or;
    const similar = await Issue.find(filter).select("title location locationArea status createdAt").limit(5).populate("reportedBy", "name").lean();
    res.json({ similar });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mount comments under /api/issues/:issueId/comments
router.use("/:issueId/comments", commentsRouter);

// GET /api/issues/:id/suggest-workers — admin only; returns workers matching location + category (keyword/area + skillType)
router.get("/:id/suggest-workers", protect, restrictTo("admin"), async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id).lean();
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    const locationText = [issue.location, issue.locationArea, issue.locationDistrict, issue.locationLandmark].filter(Boolean).join(" ").toLowerCase();
    const category = issue.category || "Other";
    const categoryToSkill = { Sanitation: "Sanitation", Roads: "Roads", Infrastructure: "Infrastructure", Streetlight: "Streetlight", Electrical: "Electrical", Normal: "General", Other: "General" };
    const preferredSkill = categoryToSkill[category] || "General";
    const workers = await User.find({ role: "worker", deactivated: { $ne: true } })
      .select("_id name email assignedAreas skillType")
      .lean();
    const scored = workers.map((w) => {
      let score = 0;
      const areas = (w.assignedAreas || []).map((a) => a.toLowerCase());
      const skillMatch = (w.skillType || "General") === preferredSkill || (w.skillType || "General") === "General";
      if (skillMatch) score += 2;
      const areaMatch = areas.some((a) => locationText.includes(a) || a && locationText.includes(a));
      if (areaMatch) score += 3;
      return { ...w, _matchScore: score };
    });
    scored.sort((a, b) => (b._matchScore - a._matchScore));
    const suggested = scored.filter((w) => w._matchScore > 0).map(({ _matchScore, ...w }) => w);
    const rest = scored.filter((w) => w._matchScore === 0).map(({ _matchScore, ...w }) => w);
    res.json({ suggested, rest: rest.slice(0, 10) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/issues/:id — single issue (owner, admin, or assigned worker)
router.get("/:id", protect, async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id)
      .populate("reportedBy", "name email")
      .populate("assignedTo", "name email")
      .lean();
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    const isOwner = issue.reportedBy?._id?.toString() === req.user._id.toString();
    const isAssigned = issue.assignedTo?._id?.toString() === req.user._id.toString();
    if (req.user.role !== "admin" && !isOwner && !isAssigned) {
      return res.status(403).json({ error: "Not authorized to view this issue" });
    }
    res.json({ issue: withImageUrl(issue) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/issues — create (optional image; ML suggests category if no category provided)
router.post(
  "/",
  protect,
  upload.single("image"),
  createIssueValidations,
  handleValidation,
  async (req, res) => {
    try {
      let { title, description, category, location, locationArea, locationLandmark, locationPincode, locationDistrict, locationExactDetails, latitude, longitude } = req.body || {};
      title = title?.trim();
      description = description?.trim();
      const lat = latitude != null && latitude !== "" ? parseFloat(latitude) : null;
      const lng = longitude != null && longitude !== "" ? parseFloat(longitude) : null;

      const hasDetail = [locationArea, locationLandmark, locationPincode, locationDistrict, locationExactDetails].some((v) => v && String(v).trim());
      if (hasDetail) {
        location = buildLocationString({ locationArea, locationLandmark, locationPincode, locationDistrict, locationExactDetails });
      } else {
        location = (location && location.trim()) || "";
      }

      let imagePath = "";
      let imageClass = null;
      let imageConfidence = null;
      if (req.file) {
        imagePath = req.file.path;
        if (!category) {
          try {
            const result = await predictFromFile(req.file.path, { topK: 1 });
            imageClass = result.predicted_class;
            imageConfidence = result.confidence;
            category = CATEGORY_MAP[imageClass] ?? imageClass;
          } catch (e) {
            category = category || "Other";
          }
        } else {
          try {
            const result = await predictFromFile(req.file.path, { topK: 1 });
            imageClass = result.predicted_class;
            imageConfidence = result.confidence;
          } catch (e) {}
        }
      }

      if (!category || !VALID_CATEGORIES.includes(category)) {
        category = "Other";
      }

      const priority = inferPriorityFromText(title, description);
      const priorityScore = computePriorityScore(priority, imageClass, imageConfidence);
      const priorityOrder = PRIORITY_ORDER[priority] ?? 2;

      const now = new Date();
      const slaDays = { Urgent: 1, High: 3, Medium: 7, Low: 14 };
      const days = slaDays[priority] ?? 7;
      const dueDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

      const issue = await Issue.create({
        title,
        description,
        category,
        location,
        locationArea: (locationArea && locationArea.trim()) || "",
        locationLandmark: (locationLandmark && locationLandmark.trim()) || "",
        locationPincode: (locationPincode && locationPincode.trim()) || "",
        locationDistrict: (locationDistrict && locationDistrict.trim()) || "",
        locationExactDetails: (locationExactDetails && locationExactDetails.trim()) || "",
        latitude: lat,
        longitude: lng,
        priority,
        priorityOrder,
        priorityScore,
        imagePath,
        status: "New",
        dueDate,
        reportedBy: req.user._id,
        auditLog: [{ action: "created", userId: req.user._id, details: "Issue reported" }],
      });
      const populated = await Issue.findById(issue._id).populate("reportedBy", "name email emailNotifications").lean();
      if (populated.reportedBy?.email && populated.reportedBy?.emailNotifications !== false) {
        sendIssueRegisteredEmail({
          to: populated.reportedBy.email,
          name: populated.reportedBy.name,
          issueTitle: populated.title,
          issueId: populated._id.toString(),
          category: populated.category,
          referenceId: populated._id.toString(),
        }).then(() => console.log("[Mail] Registration email sent to", populated.reportedBy.email)).catch((err) => console.error("[Mail] Registration email failed:", err.message));
      } else {
        if (!populated.reportedBy?.email) console.log("[Mail] Skipped registration email: no reporter email");
        else if (populated.reportedBy?.emailNotifications === false) console.log("[Mail] Skipped registration email: notifications disabled for", populated.reportedBy.email);
      }
      res.status(201).json({ issue: withImageUrl(populated) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// PATCH /api/issues/:id — owner updates (title, description, category, location)
router.patch("/:id", protect, updateIssueValidations, handleValidation, async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    if (issue.reportedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "Not authorized to update this issue" });
    }
    const { title, description, category, location, locationArea, locationLandmark, locationPincode, locationDistrict, locationExactDetails, latitude, longitude } = req.body || {};
    if (title !== undefined) issue.title = title.trim();
    if (description !== undefined) issue.description = description.trim();
    if (category !== undefined && VALID_CATEGORIES.includes(category)) issue.category = category;
    const hasDetail = [locationArea, locationLandmark, locationPincode, locationDistrict, locationExactDetails].some((v) => v !== undefined && v !== null && String(v).trim() !== "");
    if (hasDetail) {
      issue.location = buildLocationString({
        locationArea: locationArea ?? issue.locationArea,
        locationLandmark: locationLandmark ?? issue.locationLandmark,
        locationPincode: locationPincode ?? issue.locationPincode,
        locationDistrict: locationDistrict ?? issue.locationDistrict,
        locationExactDetails: locationExactDetails ?? issue.locationExactDetails,
      });
      if (locationArea !== undefined) issue.locationArea = (locationArea && locationArea.trim()) || "";
      if (locationLandmark !== undefined) issue.locationLandmark = (locationLandmark && locationLandmark.trim()) || "";
      if (locationPincode !== undefined) issue.locationPincode = (locationPincode && locationPincode.trim()) || "";
      if (locationDistrict !== undefined) issue.locationDistrict = (locationDistrict && locationDistrict.trim()) || "";
      if (locationExactDetails !== undefined) issue.locationExactDetails = (locationExactDetails && locationExactDetails.trim()) || "";
    } else if (location !== undefined) {
      issue.location = location.trim();
    }
    if (latitude !== undefined) issue.latitude = latitude != null && latitude !== "" ? parseFloat(latitude) : null;
    if (longitude !== undefined) issue.longitude = longitude != null && longitude !== "" ? parseFloat(longitude) : null;
    await issue.save();
    const populated = await Issue.findById(issue._id).populate("reportedBy", "name email").lean();
    res.json({ issue: withImageUrl(populated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/issues/:id/assign — admin only; body: { workerId }; sets assignedTo, status=Assigned, audit, notifies reporter
const assignValidations = [body("workerId").notEmpty().withMessage("workerId is required").isMongoId().withMessage("Invalid worker ID")];
router.patch("/:id/assign", protect, restrictTo("admin"), assignValidations, handleValidation, async (req, res) => {
  try {
    const workerId = String(req.body.workerId || "").trim();
    if (!workerId) return res.status(400).json({ error: "workerId is required" });
    const worker = await User.findById(workerId).select("_id name email role deactivated").lean();
    if (!worker) return res.status(400).json({ error: "Invalid worker" });
    if (worker.role !== "worker") return res.status(400).json({ error: "Invalid worker" });
    if (worker.deactivated) return res.status(400).json({ error: "Worker account is deactivated" });
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    issue.assignedTo = workerId;
    issue.assignedAt = new Date();
    issue.status = "Assigned";
    issue.auditLog = issue.auditLog || [];
    issue.auditLog.push({ action: "assigned", userId: req.user._id, details: `Assigned to ${worker.name}` });
    await issue.save();
    const populated = await Issue.findById(issue._id)
      .populate({ path: "reportedBy", select: "name email emailNotifications" })
      .populate("assignedTo", "name email")
      .lean();
    const workerEmail = (worker.email || "").trim();
    if (workerEmail) {
      try {
        await sendIssueAssignedToWorkerEmail({
          to: workerEmail,
          name: worker.name || "Worker",
          issueTitle: populated.title,
          issueId: populated._id.toString(),
        });
      } catch (err) {
        console.error("[Mail] Worker assignment email failed:", err.message);
      }
    }
    const reporter = populated.reportedBy;
    const reporterEmail = (reporter?.email || "").trim();
    if (reporterEmail && reporter?.emailNotifications !== false) {
      try {
        await sendIssueAssignedEmail({
          to: reporterEmail,
          name: reporter.name || "Citizen",
          issueTitle: populated.title,
          issueId: populated._id.toString(),
          workerName: worker.name,
        });
      } catch (err) {
        console.error("[Mail] Reporter assignment email failed:", err.message);
      }
    }
    await Notification.create({
      user: populated.reportedBy._id,
      type: "assigned",
      title: "Issue assigned",
      body: `Your issue "${populated.title}" was assigned to ${worker.name}.`,
      issue: populated._id,
    });
    await Notification.create({
      user: workerId,
      type: "assigned",
      title: "New assignment",
      body: `You have been assigned to resolve: ${populated.title}. Open My tasks to view.`,
      issue: populated._id,
    });
    res.json({ issue: withImageUrl(populated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/issues/:id/priority — admin only
router.patch("/:id/priority", protect, restrictTo("admin"), updatePriorityValidations, handleValidation, async (req, res) => {
  try {
    const { priority } = req.body;
    const update = { priority, priorityOrder: PRIORITY_ORDER[priority] ?? 2 };
    const issue = await Issue.findByIdAndUpdate(req.params.id, update, { new: true })
      .populate("reportedBy", "name email")
      .lean();
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    res.json({ issue: withImageUrl(issue) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/issues/:id/status — admin: any status; worker: only if assigned, can set In Progress / Completed
router.patch("/:id/status", protect, updateStatusValidations, handleValidation, async (req, res) => {
  try {
    const { status } = req.body;
    const issueDoc = await Issue.findById(req.params.id);
    if (!issueDoc) return res.status(404).json({ error: "Issue not found" });
    const isAdmin = req.user.role === "admin";
    const isAssignedWorker = issueDoc.assignedTo?.toString() === req.user._id.toString();
    if (!isAdmin && !isAssignedWorker) return res.status(403).json({ error: "Not authorized to update this issue status" });
    if (!isAdmin && isAssignedWorker && !["In Progress", "Completed"].includes(status)) {
      return res.status(403).json({ error: "Workers can only set status to In Progress or Completed" });
    }
    const before = await Issue.findById(req.params.id).select("status reportedBy title").lean();
    issueDoc.status = status;
    issueDoc.auditLog = issueDoc.auditLog || [];
    issueDoc.auditLog.push({ action: "status_change", userId: req.user._id, details: `${before.status} → ${status}` });
    if (status === "Completed" || status === "Resolved") {
      issueDoc.completedAt = issueDoc.completedAt || new Date();
    }
    await issueDoc.save();
    const issue = await Issue.findById(req.params.id).populate("reportedBy", "name email emailNotifications").populate("assignedTo", "name email").lean();

    const completedStatus = status === "Completed" || status === "Resolved";
    if (before && before.status !== status && completedStatus && issue.reportedBy?.email && issue.reportedBy?.emailNotifications !== false) {
      sendIssueCompletedEmail({
        to: issue.reportedBy.email,
        name: issue.reportedBy.name,
        issueTitle: issue.title,
        issueId: issue._id.toString(),
      }).then(() => console.log("[Mail] Completed email sent to", issue.reportedBy.email)).catch((err) => console.error("[Mail] Completed email failed:", err.message));
    }
    if (completedStatus && issue.reportedBy?._id) {
      await Notification.create({
        user: issue.reportedBy._id,
        type: "completed",
        title: "Issue completed",
        body: `Your issue "${issue.title}" was marked as completed.`,
        issue: issue._id,
      });
    }
    if (completedStatus) {
      const admins = await User.find({ role: "admin", deactivated: { $ne: true } }).select("_id").lean();
      for (const admin of admins) {
        await Notification.create({
          user: admin._id,
          type: "completed",
          title: "Issue completed",
          body: `Issue "${issue.title}" was marked as completed.`,
          issue: issue._id,
        });
      }
    }
    res.json({ issue: withImageUrl(issue) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/issues/:id — admin only
router.delete("/:id", protect, restrictTo("admin"), async (req, res) => {
  try {
    const issue = await Issue.findByIdAndDelete(req.params.id);
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    res.json({ message: "Issue deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/issues/:id/complete — worker only; upload proof image + notes; sets status=Completed, completionProof, notifies reporter
router.post("/:id/complete", protect, restrictTo("worker"), upload.single("proofImage"), async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    if (issue.assignedTo?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "Not assigned to you" });
    }
    const notes = (req.body && req.body.notes && String(req.body.notes).trim()) || "";
    const proofPath = req.file ? req.file.path : "";
    issue.completionProof = {
      imagePath: proofPath,
      notes,
      completedAt: new Date(),
    };
    issue.completedAt = new Date();
    issue.status = "Completed";
    issue.auditLog = issue.auditLog || [];
    issue.auditLog.push({ action: "completed", userId: req.user._id, details: notes || "Work completed with proof" });
    await issue.save();
    const populated = await Issue.findById(issue._id).populate("reportedBy", "name email emailNotifications").populate("assignedTo", "name email").lean();
    if (populated.reportedBy?.email && populated.reportedBy?.emailNotifications !== false) {
      sendIssueCompletedEmail({
        to: populated.reportedBy.email,
        name: populated.reportedBy.name,
        issueTitle: populated.title,
        issueId: populated._id.toString(),
      }).then(() => console.log("[Mail] Completed email sent to", populated.reportedBy.email)).catch((err) => console.error("[Mail] Completed email failed:", err.message));
    }
    if (populated.reportedBy?._id) {
      await Notification.create({
        user: populated.reportedBy._id,
        type: "completed",
        title: "Issue completed",
        body: `Your issue "${populated.title}" was completed by the assigned worker.`,
        issue: populated._id,
      });
    }
    const admins = await User.find({ role: "admin", deactivated: { $ne: true } }).select("_id").lean();
    for (const admin of admins) {
      await Notification.create({
        user: admin._id,
        type: "completed",
        title: "Issue completed",
        body: `Issue "${populated.title}" was completed by the assigned worker.`,
        issue: populated._id,
      });
    }
    res.json({ issue: withImageUrl(populated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/issues/:id/flag — report abuse / flag issue (citizen or any authenticated user, once per user)
router.post("/:id/flag", protect, async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    const userId = req.user._id.toString();
    if (issue.flaggedBy.some((id) => id.toString() === userId)) return res.json({ issue: withImageUrl((await Issue.findById(issue._id).populate("reportedBy", "name email").lean())) });
    issue.flaggedBy = issue.flaggedBy || [];
    issue.flaggedBy.push(req.user._id);
    issue.flaggedCount = issue.flaggedBy.length;
    await issue.save();
    const populated = await Issue.findById(issue._id).populate("reportedBy", "name email").lean();
    res.json({ issue: withImageUrl(populated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/issues/bulk — admin only; body: { ids: string[], status?: string, priority?: string, workerId?: string }
router.patch("/bulk", protect, restrictTo("admin"), async (req, res) => {
  try {
    const { ids, status, priority, workerId } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ error: "ids array required" });
    const update = {};
    if (status) update.status = status;
    if (priority) update.priority = priority; if (priority) update.priorityOrder = PRIORITY_ORDER[priority] ?? 2;
    if (workerId) { update.assignedTo = workerId; update.assignedAt = new Date(); update.status = "Assigned"; }
    const result = await Issue.updateMany({ _id: { $in: ids } }, update);
    res.json({ updated: result.modifiedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/issues/:id/support — toggle support (upvote)
router.post("/:id/support", protect, async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    const userId = req.user._id.toString();
    const idx = issue.supporters.findIndex((id) => id.toString() === userId);
    if (idx === -1) {
      issue.supporters.push(req.user._id);
      issue.supportCount = issue.supporters.length;
    } else {
      issue.supporters.splice(idx, 1);
      issue.supportCount = issue.supporters.length;
    }
    await issue.save();
    const populated = await Issue.findById(issue._id).populate("reportedBy", "name email").lean();
    res.json({ issue: withImageUrl(populated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
