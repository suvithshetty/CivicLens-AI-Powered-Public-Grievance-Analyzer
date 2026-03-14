/**
 * Create or update a user as worker. If the user does not exist, creates them with a default password.
 * Usage: node scripts/create-worker.js <email> [area1] [area2] [--skill=Roads]
 * Or:   WORKER_EMAIL=u@x.com WORKER_AREAS=JP Nagar,BTM WORKER_SKILL=Sanitation node scripts/create-worker.js
 *
 * Default password for new users: ChangeMe123 (set CREATE_WORKER_PASSWORD in .env to override).
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const User = require("../models/User.js");

const email = process.env.WORKER_EMAIL || process.argv[2];
const areasFromEnv = process.env.WORKER_AREAS ? process.env.WORKER_AREAS.split(",").map((s) => s.trim()) : [];
const skillFromEnv = process.env.WORKER_SKILL || "";
const args = process.argv.slice(2);
const skillArg = args.find((a) => a.startsWith("--skill="));
const areasFromArgs = args.filter((a) => !a.startsWith("--")).slice(1).map((a) => a.trim()).filter(Boolean);
const assignedAreas = areasFromEnv.length ? areasFromEnv : areasFromArgs;
const skillType = (skillArg ? skillArg.replace("--skill=", "") : skillFromEnv) || "General";
const defaultPassword = process.env.CREATE_WORKER_PASSWORD || "ChangeMe123";

if (!email) {
  console.error("Usage: node scripts/create-worker.js <email> [area1] [area2] [--skill=Roads]");
  console.error("   or: WORKER_EMAIL=u@x.com WORKER_AREAS=JP Nagar,BTM WORKER_SKILL=Sanitation node scripts/create-worker.js");
  process.exit(1);
}

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  const normalizedEmail = email.toLowerCase().trim();
  let user = await User.findOne({ email: normalizedEmail });

  if (user) {
    user = await User.findOneAndUpdate(
      { email: normalizedEmail },
      { role: "worker", assignedAreas, skillType },
      { new: true }
    );
    console.log("Worker updated:", user.email, "| areas:", user.assignedAreas, "| skill:", user.skillType);
  } else {
    const name = process.env.CREATE_WORKER_NAME || normalizedEmail.split("@")[0];
    user = await User.create({
      name,
      email: normalizedEmail,
      password: defaultPassword,
      role: "worker",
      assignedAreas,
      skillType,
    });
    console.log("Worker created:", user.email, "| areas:", user.assignedAreas, "| skill:", user.skillType);
    console.log("Default password:", defaultPassword, "(tell the worker to change it in Profile)");
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
