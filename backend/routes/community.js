const express = require("express");
const path = require("path");
const { query } = require("express-validator");
const Issue = require("../models/Issue.js");
const { protect } = require("../middleware/auth.js");
const { handleValidation } = require("../middleware/validate.js");

const router = express.Router();

const VALID_CATEGORIES = ["Sanitation", "Roads", "Infrastructure", "Streetlight", "Normal", "Other"];
const VALID_STATUSES = ["New", "Assigned", "In Progress", "Pending", "Completed", "Resolved"];
const VALID_PRIORITIES = ["Low", "Medium", "High", "Urgent"];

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

const listValidations = [
  query("status").optional().isIn(VALID_STATUSES).withMessage("Invalid status filter"),
  query("category").optional().isIn(VALID_CATEGORIES).withMessage("Invalid category filter"),
  query("priority").optional().isIn(VALID_PRIORITIES).withMessage("Invalid priority filter"),
  query("location").optional().trim().isLength({ max: 200 }).withMessage("Location filter too long"),
  query("q").optional().trim().isLength({ max: 200 }).withMessage("Search too long"),
  query("page").optional().isInt({ min: 1 }).toInt().withMessage("Page must be a positive integer"),
  query("limit").optional().isInt({ min: 1, max: 100 }).toInt().withMessage("Limit must be between 1 and 100"),
];

// GET /api/community/issues — all issues (community feed), paginated
router.get("/issues", protect, listValidations, handleValidation, async (req, res) => {
  try {
    const { status, category, priority, location, q, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (priority) filter.priority = priority;
    if (location) filter.location = { $regex: location, $options: "i" };
    if (q && q.trim()) filter.$or = [{ title: { $regex: q.trim(), $options: "i" } }, { description: { $regex: q.trim(), $options: "i" } }, { location: { $regex: q.trim(), $options: "i" } }, { locationArea: { $regex: q.trim(), $options: "i" } }];

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [total, issues] = await Promise.all([
      Issue.countDocuments(filter),
      Issue.find(filter)
        .sort({ priorityOrder: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .select("title description category location locationArea locationLandmark locationPincode locationDistrict locationExactDetails latitude longitude status priority priorityScore supportCount reportedBy assignedTo createdAt imagePath completionProof")
        .populate("reportedBy", "name")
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

module.exports = router;

