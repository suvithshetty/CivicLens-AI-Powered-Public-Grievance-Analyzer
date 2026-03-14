/**
 * Admin stats API: issues per area, resolution time, counts by status/priority/category.
 */
const express = require("express");
const Issue = require("../models/Issue.js");
const { protect, restrictTo } = require("../middleware/auth.js");

const router = express.Router();

// GET /api/admin/stats — admin only; returns aggregated analytics
router.get("/", protect, restrictTo("admin"), async (req, res) => {
  try {
    const completedStatuses = ["Completed", "Resolved"];

    const [
      totalIssues,
      completedCount,
      byArea,
      byStatus,
      byPriority,
      byCategory,
      resolutionTimes,
    ] = await Promise.all([
      Issue.countDocuments(),
      Issue.countDocuments({ status: { $in: completedStatuses } }),
      Issue.aggregate([
        {
          $group: {
            _id: {
              $cond: {
                if: { $and: [{ $ne: ["$locationArea", ""] }, { $ne: ["$locationArea", null] }] },
                then: "$locationArea",
                else: { $cond: { if: { $and: [{ $ne: ["$location", ""] }, { $ne: ["$location", null] }] }, then: "$location", else: "(unspecified)" } },
              },
            },
            count: { $sum: 1 },
          },
        },
        { $project: { area: "$_id", count: 1, _id: 0 } },
        { $sort: { count: -1 } },
        { $limit: 20 },
      ]),
      Issue.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
        { $project: { status: "$_id", count: 1, _id: 0 } },
        { $sort: { count: -1 } },
      ]),
      Issue.aggregate([
        { $group: { _id: "$priority", count: { $sum: 1 } } },
        { $project: { priority: "$_id", count: 1, _id: 0 } },
        { $sort: { count: -1 } },
      ]),
      Issue.aggregate([
        { $group: { _id: "$category", count: { $sum: 1 } } },
        { $project: { category: "$_id", count: 1, _id: 0 } },
        { $sort: { count: -1 } },
      ]),
      Issue.find(
        { status: { $in: completedStatuses }, completedAt: { $exists: true, $ne: null } },
        { completedAt: 1, createdAt: 1 }
      ).lean(),
    ]);

    const resolutionHours = resolutionTimes
      .map((doc) => {
        const end = doc.completedAt ? new Date(doc.completedAt).getTime() : null;
        const start = doc.createdAt ? new Date(doc.createdAt).getTime() : null;
        if (end && start && end >= start) return (end - start) / (1000 * 60 * 60);
        return null;
      })
      .filter((h) => h != null);
    const resolutionTimeAvgHours = resolutionHours.length
      ? resolutionHours.reduce((a, b) => a + b, 0) / resolutionHours.length
      : null;

    res.json({
      totalIssues,
      completedCount,
      resolutionTimeAvgHours: resolutionTimeAvgHours != null ? Math.round(resolutionTimeAvgHours * 10) / 10 : null,
      resolutionTimeSampleCount: resolutionHours.length,
      byArea: byArea.map((x) => ({ area: x.area || "(unknown)", count: x.count })),
      byStatus,
      byPriority,
      byCategory,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
