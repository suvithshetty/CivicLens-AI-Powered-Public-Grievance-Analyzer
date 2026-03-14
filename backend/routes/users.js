const express = require("express");
const { body } = require("express-validator");
const User = require("../models/User.js");
const { protect, restrictTo } = require("../middleware/auth.js");
const { handleValidation } = require("../middleware/validate.js");

const router = express.Router();

// GET /api/users/me
router.get("/me", protect, async (req, res) => {
  res.json({ user: req.user });
});

// GET /api/users/me/stats — citizen profile stats: reported count, resolved count, resolution rate
router.get("/me/stats", protect, async (req, res) => {
  try {
    const Issue = require("../models/Issue.js");
    const [reportedCount, resolvedCount] = await Promise.all([
      Issue.countDocuments({ reportedBy: req.user._id }),
      Issue.countDocuments({ reportedBy: req.user._id, status: { $in: ["Completed", "Resolved"] } }),
    ]);
    res.json({ reportedCount, resolvedCount, resolutionRate: reportedCount ? Math.round((resolvedCount / reportedCount) * 100) : 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const updateMeValidations = [
  body("profileLocation.label").optional().trim().isLength({ max: 200 }).withMessage("Location label too long"),
  body("profileLocation.placeId").optional().trim().isLength({ max: 200 }).withMessage("placeId too long"),
  body("profileLocation.lat").optional().isFloat({ min: -90, max: 90 }).withMessage("Latitude must be between -90 and 90"),
  body("profileLocation.lng").optional().isFloat({ min: -180, max: 180 }).withMessage("Longitude must be between -180 and 180"),
  body("emailNotifications").optional().isBoolean().withMessage("emailNotifications must be boolean"),
];

// PATCH /api/users/me
router.patch("/me", protect, updateMeValidations, handleValidation, async (req, res) => {
  try {
    const { profileLocation, emailNotifications } = req.body || {};
    const updates = {};
    if (profileLocation) {
      updates.profileLocation = {
        label: profileLocation.label ?? "",
        placeId: profileLocation.placeId ?? "",
        lat: profileLocation.lat,
        lng: profileLocation.lng,
      };
    }
    if (emailNotifications !== undefined) updates.emailNotifications = emailNotifications;

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select("-password");
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/users/:id — admin only; update role (e.g. set worker), assignedAreas, skillType for worker management
const updateUserByAdminValidations = [
  body("role").optional().isIn(["citizen", "admin", "worker"]).withMessage("Invalid role"),
  body("assignedAreas").optional().isArray().withMessage("assignedAreas must be array"),
  body("assignedAreas.*").optional().trim().isLength({ max: 100 }),
  body("skillType").optional().trim().isLength({ max: 50 }).withMessage("skillType too long"),
  body("deactivated").optional().isBoolean().withMessage("deactivated must be boolean"),
];
router.patch("/:id", protect, restrictTo("admin"), updateUserByAdminValidations, handleValidation, async (req, res) => {
  try {
    const { role, assignedAreas, skillType, deactivated } = req.body || {};
    if (req.params.id === req.user._id.toString() && deactivated === true) return res.status(400).json({ error: "Cannot deactivate yourself" });
    const updates = {};
    if (role !== undefined) updates.role = role;
    if (assignedAreas !== undefined) updates.assignedAreas = assignedAreas.map((a) => String(a).trim()).filter(Boolean);
    if (skillType !== undefined) updates.skillType = String(skillType).trim() || "General";
    if (deactivated !== undefined) updates.deactivated = deactivated;
    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select("-password");
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

