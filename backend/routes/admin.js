const express = require("express");
const path = require("path");
const Issue = require("../models/Issue.js");
const User = require("../models/User.js");
const { protect, restrictTo } = require("../middleware/auth.js");
const { query } = require("express-validator");
const { handleValidation } = require("../middleware/validate.js");

const router = express.Router();

const VALID_STATUSES = ["New", "Assigned", "In Progress", "Pending", "Completed", "Resolved"];
const VALID_CATEGORIES = ["Sanitation", "Roads", "Infrastructure", "Streetlight", "Normal", "Other"];
const VALID_PRIORITIES = ["Low", "Medium", "High", "Urgent"];

const exportValidations = [
  query("status").optional().isIn(VALID_STATUSES),
  query("category").optional().isIn(VALID_CATEGORIES),
  query("priority").optional().isIn(VALID_PRIORITIES),
  query("location").optional().trim().isLength({ max: 200 }),
  query("q").optional().trim().isLength({ max: 200 }),
  query("limit").optional().isInt({ min: 1, max: 5000 }).toInt(),
];

// GET /api/admin/export — CSV export (admin only), same filters as community/issues (status, category, priority, location, q)
router.get("/export", protect, restrictTo("admin"), exportValidations, handleValidation, async (req, res) => {
  try {
    const { status, category, priority, location, q, limit = 1000 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (priority) filter.priority = priority;
    const andParts = [];
    if (location && location.trim()) andParts.push({ $or: [{ locationArea: new RegExp(location.trim(), "i") }, { location: new RegExp(location.trim(), "i") }] });
    if (q && q.trim()) andParts.push({ $or: [{ title: new RegExp(q.trim(), "i") }, { description: new RegExp(q.trim(), "i") }, { location: new RegExp(q.trim(), "i") }, { locationArea: new RegExp(q.trim(), "i") }] });
    if (andParts.length) filter.$and = andParts;
    const issues = await Issue.find(filter)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit, 10) || 1000)
      .populate("reportedBy", "name email")
      .populate("assignedTo", "name email")
      .lean();
    const headers = "id,title,category,status,priority,location,area,reporter,reporterEmail,assignedTo,createdAt,completedAt\n";
    const escape = (v) => (v == null ? "" : `"${String(v).replace(/"/g, '""')}"`);
    const rows = issues.map(
      (i) =>
        `${i._id},${escape(i.title)},${escape(i.category)},${escape(i.status)},${escape(i.priority)},${escape(i.location)},${escape(i.locationArea)},${escape(i.reportedBy?.name)},${escape(i.reportedBy?.email)},${escape(i.assignedTo?.name)},${escape(i.createdAt)},${escape(i.completedAt)}`
    );
    const csv = headers + rows.join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename=civiclens-issues-${Date.now()}.csv`);
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/users — list all users (admin only), for user management
router.get("/users", protect, restrictTo("admin"), async (req, res) => {
  try {
    const users = await User.find({}).select("name email role deactivated createdAt").sort({ createdAt: -1 }).lean();
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/users/:id/deactivate — set deactivated (admin only)
router.patch("/users/:id/deactivate", protect, restrictTo("admin"), async (req, res) => {
  try {
    const { deactivated } = req.body;
    if (req.params.id === req.user._id.toString()) return res.status(400).json({ error: "Cannot deactivate yourself" });
    const user = await User.findByIdAndUpdate(req.params.id, { deactivated: !!deactivated }, { new: true }).select("-password").lean();
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
