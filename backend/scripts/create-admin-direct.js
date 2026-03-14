/**
 * Create an admin user directly (no need to sign up first).
 * Usage: node scripts/create-admin-direct.js
 * Or:   ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=password123 node scripts/create-admin-direct.js
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const User = require("../models/User.js");

const email = process.env.ADMIN_EMAIL || "admin@civiclens.local";
const password = process.env.ADMIN_PASSWORD || "admin123";
const name = process.env.ADMIN_NAME || "Administrator";

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    await User.findOneAndUpdate(
      { email: email.toLowerCase().trim() },
      { role: "admin", name }
    );
    console.log("Existing user promoted to admin:", email);
  } else {
    const user = await User.create({
      name,
      email: email.toLowerCase().trim(),
      password,
      role: "admin",
    });
    console.log("Admin created:", user.email);
  }
  console.log("\nAdmin credentials:");
  console.log("Email:", email);
  console.log("Password:", password);
  console.log("\nYou can now log in with these credentials.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
