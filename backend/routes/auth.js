const express = require("express");
const { body } = require("express-validator");
const jwt = require("jsonwebtoken");
const User = require("../models/User.js");
const { setTokenCookie, clearTokenCookie, protect } = require("../middleware/auth.js");
const { handleValidation } = require("../middleware/validate.js");

const router = express.Router();

const signToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
};

const AREAS = ["Banashankari", "Jayanagar", "Majestic", "Electronic City", "Whitefield", "Kudlu Gate", "BTM Layout", "JP Nagar", "Attibele", "Basavanagudi"];

const signupValidations = [
  body("name").trim().notEmpty().withMessage("Name is required").isLength({ max: 100 }).withMessage("Name too long"),
  body("email").trim().notEmpty().withMessage("Email is required").isEmail().withMessage("Invalid email").normalizeEmail(),
  body("password").notEmpty().withMessage("Password is required").isLength({ min: 6, max: 128 }).withMessage("Password must be 6–128 characters"),
  body("role").optional().isIn(["citizen", "worker"]).withMessage("Invalid role"),
  body("area").optional().trim().isIn(AREAS).withMessage("Invalid area"),
];

const loginValidations = [
  body("email").trim().notEmpty().withMessage("Email is required").normalizeEmail(),
  body("password").notEmpty().withMessage("Password is required"),
];

// Normalize area to match AREAS (trim + case-insensitive match) so worker signup is reliable
function normalizeArea(area) {
  if (!area || typeof area !== "string") return null;
  const trimmed = area.trim();
  const found = AREAS.find((a) => a.toLowerCase() === trimmed.toLowerCase());
  return found || null;
}

// POST /api/auth/signup
router.post("/signup", signupValidations, handleValidation, async (req, res) => {
  try {
    const { name, email, password, role, area } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ error: "Email already registered" });
    }
    const payload = { name, email: email.toLowerCase(), password };
    const normalizedArea = normalizeArea(area);
    if (role === "worker" && normalizedArea) {
      payload.role = "worker";
      payload.assignedAreas = [normalizedArea];
    }
    const user = await User.create(payload);
    const token = signToken(user._id);
    setTokenCookie(res, token);
    res.status(201).json({
      user: { id: user._id, name: user.name, email: user.email, role: user.role || "citizen" },
    });
  } catch (err) {
    const isDbError =
      err.name === "MongoServerError" ||
      err.message?.includes("ECONNREFUSED") ||
      err.message?.includes("MongoNetworkError");
    const message = isDbError
      ? "Database unavailable. Please ensure MongoDB is running (e.g. mongod or Docker)."
      : (err.message || "Signup failed");
    res.status(500).json({ error: message });
  }
});

// POST /api/auth/login
router.post("/login", loginValidations, handleValidation, async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
    if (!user || !(await user.correctPassword(password))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    if (user.deactivated) {
      return res.status(403).json({ error: "Account is deactivated. Contact support." });
    }
    const token = signToken(user._id);
    setTokenCookie(res, token);
    res.json({
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Login failed" });
  }
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  clearTokenCookie(res);
  res.json({ message: "Logged out" });
});

// GET /api/auth/me (current user, requires auth) — same shape as login so frontend always has id + role
router.get("/me", protect, (req, res) => {
  const u = req.user;
  res.json({
    user: {
      id: u._id?.toString(),
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role || "citizen",
      assignedAreas: u.assignedAreas,
    },
  });
});

module.exports = router;
