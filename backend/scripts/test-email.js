/**
 * Test SMTP — send one email and print success or full error.
 * Usage: node scripts/test-email.js [recipient@email.com]
 * Default recipient: SMTP_USER from .env
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const nodemailer = require("nodemailer");

const to = process.argv[2] || process.env.SMTP_USER || process.env.MAIL_FROM;
if (!to) {
  console.error("Usage: node scripts/test-email.js [recipient@email.com]");
  process.exit(1);
}

const host = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587;
const user = (process.env.SMTP_USER || "").trim();
const pass = (process.env.SMTP_PASS || "").trim();
const from = (process.env.MAIL_FROM || user).trim();

if (!user || !pass) {
  console.error("Missing SMTP_USER or SMTP_PASS in backend/.env");
  process.exit(1);
}

console.log("Testing SMTP...");
console.log("  Host:", host, "Port:", port, "User:", user);
console.log("  To:", to);
console.log("");

const transporter = nodemailer.createTransport({
  host,
  port,
  secure: port === 465,
  requireTLS: port === 587,
  auth: { user, pass },
  tls: { rejectUnauthorized: true },
  debug: true,
});

transporter
  .sendMail({
    from: from || user,
    to,
    subject: "[CivicLens] Test email",
    text: "If you receive this, SMTP is working. Sent at " + new Date().toISOString(),
  })
  .then((info) => {
    console.log("SUCCESS. Message ID:", info.messageId);
    process.exit(0);
  })
  .catch((err) => {
    console.error("FAILED:", err.message);
    if (err.response) console.error("Response:", err.response);
    if (err.code) console.error("Code:", err.code);
    process.exit(1);
  });
