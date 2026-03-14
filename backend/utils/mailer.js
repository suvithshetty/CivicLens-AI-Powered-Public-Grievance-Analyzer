/**
 * Municipal notification service — system-triggered email only.
 * Citizens do not send emails. All messages use official civic tone.
 * Config: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, APP_NAME (in .env).
 */
const nodemailer = require("nodemailer");

function getTransporter() {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").trim();

  if (!user || !pass) {
    console.warn("[Mail] SMTP not configured: SMTP_USER or SMTP_PASS missing in .env");
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user, pass },
    tls: { rejectUnauthorized: true },
  });
}


const APP_NAME = () => process.env.APP_NAME || "Civic Grievance Portal";
const FROM = () => process.env.MAIL_FROM || process.env.SMTP_USER;

/** Official civic tone — complaint registration acknowledgment (system-triggered after registration). */
async function sendIssueRegisteredEmail({ to, name, issueTitle, issueId, category, referenceId }) {
  const transporter = getTransporter();
  if (!transporter) return { skipped: true, reason: "SMTP not configured" };
  const ref = referenceId || issueId;
  const subject = `[${APP_NAME()}] Grievance registered — Reference ${ref}`;
  const text = `Dear ${name || "Citizen"},

Your grievance has been successfully registered with the municipal complaint system.

REFERENCE NUMBER: ${ref}
SUBJECT: ${issueTitle}
CATEGORY: ${category || "General"}

You may track the status of your complaint using the above reference number on the citizen portal. No further action is required from you at this stage. You will receive a system notification when your grievance is assigned for resolution and upon closure.

For status enquiries, please quote your reference number.

— ${APP_NAME()}
(This is an automated message. Please do not reply to this email.)`;
  try {
    await transporter.sendMail({ from: FROM(), to, subject, text });
    return { sent: true };
  } catch (err) {
    console.error("[Mail] Send failed (registration):", err.message);
    if (err.code) console.error("[Mail] Code:", err.code);
    throw err;
  }
}

/** Official civic tone — grievance resolved (system-triggered after resolution). */
async function sendIssueResolvedEmail({ to, name, issueTitle, issueId }) {
  const transporter = getTransporter();
  if (!transporter) return { skipped: true, reason: "SMTP not configured" };
  const subject = `[${APP_NAME()}] Grievance closed — Reference ${issueId}`;
  const text = `Dear ${name || "Citizen"},

Your grievance has been closed by the concerned department.

REFERENCE NUMBER: ${issueId}
SUBJECT: ${issueTitle}
STATUS: Resolved

The matter has been addressed as per municipal procedures. If you have any further concerns, you may lodge a new complaint through the citizen portal.

— ${APP_NAME()}
(This is an automated message. Please do not reply to this email.)`;
  try {
    await transporter.sendMail({ from: FROM(), to, subject, text });
    return { sent: true };
  } catch (err) {
    console.error("[Mail] Send failed (resolved):", err.message);
    throw err;
  }
}

/** Official civic tone — grievance assigned to field staff (system-triggered on assignment). */
async function sendIssueAssignedEmail({ to, name, issueTitle, issueId, workerName }) {
  const transporter = getTransporter();
  if (!transporter) return { skipped: true, reason: "SMTP not configured" };
  const subject = `[${APP_NAME()}] Grievance assigned for resolution — Reference ${issueId}`;
  const text = `Dear ${name || "Citizen"},

Your grievance has been assigned to the field unit for resolution.

REFERENCE NUMBER: ${issueId}
SUBJECT: ${issueTitle}
ASSIGNED TO: ${workerName || "Field staff"}

You will receive a further notification when the work is completed. You may track status on the citizen portal using your reference number.

— ${APP_NAME()}
(This is an automated message. Please do not reply to this email.)`;
  try {
    await transporter.sendMail({ from: FROM(), to, subject, text });
    return { sent: true };
  } catch (err) {
    console.error("[Mail] Send failed (assigned):", err.message);
    throw err;
  }
}

/** Official civic tone — notification to WORKER only that they have been assigned (system-triggered on assignment). */
async function sendIssueAssignedToWorkerEmail({ to, name, issueTitle, issueId }) {
  const transporter = getTransporter();
  if (!transporter) return { skipped: true, reason: "SMTP not configured" };
  const toAddress = String(to || "").trim();
  if (!toAddress) {
    console.warn("[Mail] sendIssueAssignedToWorkerEmail: no 'to' address, skipping");
    return { skipped: true };
  }
  const subject = `[${APP_NAME()}] New task assigned to you — Reference ${issueId}`;
  const text = `Dear ${name || "Field staff"},

You have been assigned to resolve the following grievance (this email is for the worker only).

REFERENCE NUMBER: ${issueId}
SUBJECT: ${issueTitle}

Please log in to the portal and open "My tasks" to view details, mark the task in progress, and submit completion when done.

— ${APP_NAME()}
(This is an automated message. Please do not reply to this email.)`;
  try {
    console.log("[Mail] Sending WORKER assignment email to:", toAddress);
    await transporter.sendMail({ from: FROM(), to: toAddress, subject, text });
    return { sent: true };
  } catch (err) {
    console.error("[Mail] Send failed (assigned-to-worker):", err.message);
    throw err;
  }
}

/** Official civic tone — grievance completed by field staff (system-triggered on completion). */
async function sendIssueCompletedEmail({ to, name, issueTitle, issueId }) {
  const transporter = getTransporter();
  if (!transporter) return { skipped: true, reason: "SMTP not configured" };
  const subject = `[${APP_NAME()}] Grievance completed — Reference ${issueId}`;
  const text = `Dear ${name || "Citizen"},

The work pertaining to your grievance has been completed by the assigned field unit.

REFERENCE NUMBER: ${issueId}
SUBJECT: ${issueTitle}
STATUS: Completed

The grievance is now closed. If the issue persists or recurs, you may lodge a fresh complaint through the citizen portal.

— ${APP_NAME()}
(This is an automated message. Please do not reply to this email.)`;
  try {
    await transporter.sendMail({ from: FROM(), to, subject, text });
    return { sent: true };
  } catch (err) {
    console.error("[Mail] Send failed (completed):", err.message);
    throw err;
  }
}

/** Official civic tone — SLA deadline exceeded (system-triggered by backend scheduler). */
async function sendSlaExceededEmail({ to, name, issueTitle, issueId, dueDate }) {
  const transporter = getTransporter();
  if (!transporter) return { skipped: true, reason: "SMTP not configured" };
  const dueStr = dueDate ? new Date(dueDate).toLocaleDateString() : "—";
  const subject = `[${APP_NAME()}] Grievance past due date — Reference ${issueId}`;
  const text = `Dear ${name || "Citizen"},

This is to inform you that the resolution deadline for your grievance has passed. The matter remains under review by the department.

REFERENCE NUMBER: ${issueId}
SUBJECT: ${issueTitle}
DUE DATE: ${dueStr}
STATUS: Under process

You need not take any action. The system has escalated the matter internally. You will be notified when the grievance is resolved.

— ${APP_NAME()}
(This is an automated message. Please do not reply to this email.)`;
  try {
    await transporter.sendMail({ from: FROM(), to, subject, text });
    return { sent: true };
  } catch (err) {
    console.error("[Mail] Send failed (SLA):", err.message);
    throw err;
  }
}

module.exports = {
  sendIssueRegisteredEmail,
  sendIssueResolvedEmail,
  sendIssueAssignedEmail,
  sendIssueAssignedToWorkerEmail,
  sendIssueCompletedEmail,
  sendSlaExceededEmail,
};
