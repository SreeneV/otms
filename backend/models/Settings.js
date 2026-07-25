import mongoose from "mongoose";

// Singleton-style collection: only one document ever exists, keyed by "global".
const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "global", unique: true },
    // 0 = "None" (no timer). Only these values are allowed from the admin UI.
    testTimerMinutes: { type: Number, enum: [0, 15, 30, 45, 60], default: 0 },
    // Number of questions a student must answer per test. Admin-configurable
    // from Settings; used by /api/tests/start instead of a hardcoded constant.
    chapterQuestionCount: { type: Number, default: 50, min: 1, max: 500 },
    fullSubjectQuestionCount: { type: Number, default: 100, min: 1, max: 1000 },
  },
  { timestamps: true }
);

const Settings = mongoose.model("Settings", settingsSchema);

export const getOrCreateSettings = async () => {
  let settings = await Settings.findOne({ key: "global" });
  if (!settings) {
    settings = await Settings.create({ key: "global" });
  }
  return settings;
};

export default Settings;
