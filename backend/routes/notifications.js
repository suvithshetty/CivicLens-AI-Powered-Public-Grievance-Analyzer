const express = require("express");
const Notification = require("../models/Notification.js");
const { protect } = require("../middleware/auth.js");

const router = express.Router();

// GET /api/notifications — list for current user, newest first
router.get("/", protect, async (req, res) => {
  try {
    const { limit = 50, unreadOnly } = req.query;
    const filter = { user: req.user._id };
    if (unreadOnly === "true") filter.read = false;
    const notifications = await Notification.find(filter)
      .populate("issue", "title status")
      .sort({ createdAt: -1 })
      .limit(Math.min(100, parseInt(limit, 10) || 50))
      .lean();
    const unreadCount = await Notification.countDocuments({ user: req.user._id, read: false });
    res.json({ notifications, unreadCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/notifications/:id/read — mark one as read
router.patch("/:id/read", protect, async (req, res) => {
  try {
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { read: true },
      { new: true }
    ).lean();
    if (!n) return res.status(404).json({ error: "Notification not found" });
    res.json({ notification: n });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/notifications/read-all — mark all as read
router.patch("/read-all", protect, async (req, res) => {
  try {
    await Notification.updateMany({ user: req.user._id }, { read: true });
    res.json({ message: "OK" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
