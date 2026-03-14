const express = require("express");
const { body } = require("express-validator");
const Comment = require("../models/Comment.js");
const Issue = require("../models/Issue.js");
const Notification = require("../models/Notification.js");
const { protect } = require("../middleware/auth.js");
const { handleValidation } = require("../middleware/validate.js");

const router = express.Router();

// GET / — list comments (issueId from parent mount /:issueId/comments)
router.get("/", protect, async (req, res) => {
  try {
    const issueId = req.params.issueId;
    const issue = await Issue.findById(issueId).select("reportedBy assignedTo").lean();
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    const userId = req.user._id.toString();
    const isOwner = issue.reportedBy?.toString() === userId;
    const isAssigned = issue.assignedTo?.toString() === userId;
    if (req.user.role !== "admin" && !isOwner && !isAssigned) return res.status(403).json({ error: "Not authorized" });
    const comments = await Comment.find({ issue: issueId })
      .populate("author", "name")
      .sort({ createdAt: 1 })
      .lean();
    res.json({ comments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const addCommentValidations = [body("body").trim().notEmpty().withMessage("Comment is required").isLength({ max: 2000 }).withMessage("Comment too long")];

// POST / — add comment (issueId from parent mount)
router.post("/", protect, addCommentValidations, handleValidation, async (req, res) => {
  try {
    const issueId = req.params.issueId;
    const issue = await Issue.findById(issueId).select("reportedBy assignedTo title").lean();
    if (!issue) return res.status(404).json({ error: "Issue not found" });
    const userId = req.user._id.toString();
    const isOwner = issue.reportedBy?.toString() === userId;
    const isAssigned = issue.assignedTo?.toString() === userId;
    if (req.user.role !== "admin" && !isOwner && !isAssigned) return res.status(403).json({ error: "Not authorized" });
    const comment = await Comment.create({
      issue: issueId,
      author: req.user._id,
      body: req.body.body.trim(),
    });
    const populated = await Comment.findById(comment._id).populate("author", "name").lean();
    // Notify reporter and assigned worker (if not the commenter)
    const notifyUserIds = [issue.reportedBy?.toString(), issue.assignedTo?.toString()].filter(Boolean);
    const unique = [...new Set(notifyUserIds)].filter((id) => id !== userId);
    for (const id of unique) {
      await Notification.create({
        user: id,
        type: "comment",
        title: "New comment",
        body: `${req.user.name} commented on: ${issue.title}`,
        issue: issue._id,
      });
    }
    res.status(201).json({ comment: populated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
