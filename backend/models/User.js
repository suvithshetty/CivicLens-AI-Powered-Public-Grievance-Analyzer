const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ["citizen", "admin", "worker"],
      default: "citizen",
    },
    // Worker-only: assigned areas (e.g. "JP Nagar", "BTM", "Whitefield") for auto-suggestion
    assignedAreas: [{ type: String, trim: true }],
    // Worker-only: skill type for category-based assignment (Roads, Electrical, Sanitation, Infrastructure, Streetlight, General)
    skillType: { type: String, trim: true, default: "General" },
    profileLocation: {
      label: { type: String, trim: true, default: "" },
      placeId: { type: String, trim: true, default: "" },
      lat: { type: Number },
      lng: { type: Number },
    },
    emailNotifications: { type: Boolean, default: true },
    deactivated: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.correctPassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model("User", userSchema);
