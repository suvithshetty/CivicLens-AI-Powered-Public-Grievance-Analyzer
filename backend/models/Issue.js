const mongoose = require("mongoose");

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
      enum: ["Sanitation", "Roads", "Infrastructure", "Streetlight", "Normal", "Other"],
    },
    location: {
      type: String,
      trim: true,
      default: "",
    },
    locationArea: { type: String, trim: true, default: "" },
    locationLandmark: { type: String, trim: true, default: "" },
    locationPincode: { type: String, trim: true, default: "" },
    locationDistrict: { type: String, trim: true, default: "" },
    locationExactDetails: { type: String, trim: true, default: "" },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Urgent"],
      default: "Medium",
    },
    priorityOrder: { type: Number, default: 2 },
    imagePath: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: ["New", "Assigned", "In Progress", "Pending", "Completed", "Resolved"],
      default: "New",
    },
    // AI-generated priority score 0–1 (higher = more urgent); used for sorting and display
    priorityScore: { type: Number, default: null },
    // Worker assignment (set when admin assigns)
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    assignedAt: { type: Date, default: null },
    // Completion proof (worker uploads when marking Completed)
    completionProof: {
      imagePath: { type: String, trim: true, default: "" },
      notes: { type: String, trim: true, default: "" },
      completedAt: { type: Date, default: null },
    },
    completedAt: { type: Date, default: null },
    // Audit trail: { action, userId, at, details }
    auditLog: [
      {
        action: { type: String, required: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        at: { type: Date, default: Date.now },
        details: { type: String, default: "" },
      },
    ],
    supportCount: {
      type: Number,
      default: 0,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    supporters: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    // SLA: optional due date (admin or auto by priority)
    dueDate: { type: Date, default: null },
    slaExceededNotifiedAt: { type: Date, default: null },
    // Report abuse: flagged by users, admin can clear or act
    flaggedCount: { type: Number, default: 0 },
    flaggedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

issueSchema.index({ status: 1, createdAt: -1 });
issueSchema.index({ reportedBy: 1 });
issueSchema.index({ assignedTo: 1, status: 1 });
issueSchema.index({ priorityOrder: -1, createdAt: -1 });
issueSchema.index({ title: "text", description: "text", location: "text" });

const PRIORITY_ORDER = { Low: 1, Medium: 2, High: 3, Urgent: 4 };
issueSchema.pre("save", function (next) {
  if (this.priority && PRIORITY_ORDER[this.priority] != null) {
    this.priorityOrder = PRIORITY_ORDER[this.priority];
  }
  next();
});

module.exports = mongoose.model("Issue", issueSchema);
