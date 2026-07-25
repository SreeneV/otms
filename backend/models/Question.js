import mongoose from "mongoose";

const questionSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true, trim: true, index: true },
    chapter: { type: String, required: true, trim: true, index: true },
    questionText: { type: String, required: true },
    optionA: { type: String, required: true },
    optionB: { type: String, required: true },
    optionC: { type: String, required: true },
    optionD: { type: String, required: true },
    // Stored as 'A' | 'B' | 'C' | 'D'
    correctOption: { type: String, required: true, enum: ["A", "B", "C", "D"] },
    difficulty: { type: String, enum: ["Easy", "Medium", "Hard"], default: "Medium" },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

questionSchema.index({ subject: 1, chapter: 1 });

export default mongoose.model("Question", questionSchema);
