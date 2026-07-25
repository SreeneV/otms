import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },

    // Traditional email/mobile/password signup. Optional (sparse-unique) because
    // roll-number based accounts (created via admin bulk upload) don't require them.
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    mobile: { type: String, unique: true, sparse: true, trim: true },
    password: { type: String, minlength: 8 }, // hashed - traditional signup only

    // Optional identifying/contact info. Required only for the traditional
    // self-signup flow (enforced at the route level there, not the schema level).
    school: { type: String, trim: true },
    state: { type: String, trim: true },
    district: { type: String, trim: true },
    role: { type: String, enum: ["student", "admin"], default: "student" },

    // Roll-number based login (created via admin bulk upload), as an alternative
    // to the traditional email/mobile + password signup flow. A student can sign
    // in with either credential below, whichever the admin has set for them -
    // there's no longer a strict "loginMethod" lock; either works if present.
    rollNumber: { type: String, unique: true, sparse: true, trim: true },
    standard: { type: String, trim: true }, // class/grade, e.g. "10"
    section: { type: String, trim: true }, // optional, e.g. "A"
    dateOfBirth: { type: Date },
    // Plaintext by design - shown/exported directly in the admin dashboard (not a
    // security-hardened credential, more like a simple class PIN for young
    // students). Deliberately NOT hashed, unlike the traditional `password` field.
    generatedPassword: { type: String },

    // Account status - deactivated users cannot sign in or use existing sessions
    isActive: { type: Boolean, default: true },

    // Session tracking (login/logout audit table behaviour)
    lastLoginAt: { type: Date },
    lastLogoutAt: { type: Date },
    isOnline: { type: Boolean, default: false },

    // Per subject+chapter progress, used to unlock "Full Subject"
    // e.g. { "Physics": ["Ch1","Ch2"], "Chemistry": [...] }
    completedChapters: {
      type: Map,
      of: [String],
      default: {},
    },
  },
  { timestamps: true }
);

userSchema.pre("save", async function (next) {
  // Only the traditional `password` field is hashed. `generatedPassword` is
  // intentionally stored as plain text - see the field comment above.
  if (this.isModified("password") && this.password) {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  }
  next();
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.compareGeneratedPassword = function (candidate) {
  if (!this.generatedPassword || !candidate) return false;
  return this.generatedPassword === String(candidate).trim();
};

// Compares a "YYYY-MM-DD" string (e.g. from an <input type="date">) against the
// stored date of birth, ignoring time-of-day/timezone components.
userSchema.methods.compareDateOfBirth = function (candidateYYYYMMDD) {
  if (!this.dateOfBirth || !candidateYYYYMMDD) return false;
  return this.dateOfBirth.toISOString().slice(0, 10) === candidateYYYYMMDD;
};

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password; // hashed traditional password - never expose
  // generatedPassword is intentionally KEPT here - admins need to see/export it.
  return obj;
};

export default mongoose.model("User", userSchema);
