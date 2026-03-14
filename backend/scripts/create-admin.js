/**
 * Promote an existing user to admin by email.
 * Usage: node scripts/create-admin.js <email>
 * Or:   ADMIN_EMAIL=admin@example.com node scripts/create-admin.js
 *
 * Ensure .env has MONGO_URI. User must already exist (sign up in the app first).
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const User = require("../models/User.js");

const email = process.env.ADMIN_EMAIL || process.argv[2];
if (!email) {
  console.error("Usage: node scripts/create-admin.js <email>");
  console.error("   or: ADMIN_EMAIL=admin@example.com node scripts/create-admin.js");
  process.exit(1);
}

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOneAndUpdate(
    { email: email.toLowerCase().trim() },
    { role: "admin" },
    { new: true }
  );
  if (!user) {
    console.error("No user found with email:", email);
    console.error("Sign up in the app first, then run this script again.");
    process.exit(1);
  }
  console.log("Admin set:", user.email);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
