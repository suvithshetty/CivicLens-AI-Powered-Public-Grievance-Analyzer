const jwt = require("jsonwebtoken");
const User = require("../models/User.js");

const COOKIE_NAME = "civiclens_token";

/**
 * Verify JWT from HttpOnly cookie and attach user to req.
 * Use after cookie-parser.
 */
const protect = async (req, res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    return res.status(401).json({ error: "Not authenticated" });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select("-password");
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }
    if (user.deactivated) {
      return res.status(403).json({ error: "Account is deactivated" });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

/**
 * Restrict to given roles (e.g. restrictTo('admin')).
 * Use after protect.
 */
const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Not authorized for this action" });
    }
    next();
  };
};

const setTokenCookie = (res, token) => {
  const isProduction = process.env.NODE_ENV === "production";
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: isProduction ? "strict" : "lax",
    secure: isProduction,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
};

const clearTokenCookie = (res) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
  });
};

module.exports = {
  protect,
  restrictTo,
  setTokenCookie,
  clearTokenCookie,
  COOKIE_NAME,
};
