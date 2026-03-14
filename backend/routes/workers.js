/**
 * Workers API: list workers (admin), used for assignment and suggest-workers.
 */
const express = require("express");
const User = require("../models/User.js");
const { protect, restrictTo } = require("../middleware/auth.js");

const router = express.Router();

// GET /api/workers — list all workers (admin only); returns name, email, assignedAreas, skillType
router.get("/", protect, restrictTo("admin"), async (req, res) => {
  try {
    const workers = await User.find({ role: "worker", deactivated: { $ne: true } })
      .select("_id name email assignedAreas skillType")
      .sort({ name: 1 })
      .lean();
    res.json({ workers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
