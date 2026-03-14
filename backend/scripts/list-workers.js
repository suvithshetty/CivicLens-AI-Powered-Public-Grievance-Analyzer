/**
 * List all workers and their emails (to verify assignment emails can be sent).
 * Usage: node scripts/list-workers.js
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const User = require("../models/User.js");

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  const workers = await User.find({ role: "worker" }).select("name email").lean();
  console.log("Workers in DB:", workers.length);
  workers.forEach((w, i) => {
    const email = (w.email || "").trim();
    console.log(`  ${i + 1}. ${w.name || "(no name)"} — ${email || "(NO EMAIL)"}`);
  });
  await mongoose.disconnect();
  process.exit(0);
}
main().catch((err) => {
  console.error(err);
  process.exit(1);
});
