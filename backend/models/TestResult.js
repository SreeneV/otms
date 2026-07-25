import mongoose from "mongoose";

const answerSchema = new mongoose.Schema(
  {
    question: { type: mongoose.Schema.Types.ObjectId, ref: "Question", required: true },
    questionText: String,
    optionA: String,
    optionB: String,
    optionC: String,
    optionD: String,
    correctOption: { type: String, enum: ["A", "B", "C", "D"] },
    selectedOption: { type: String, enum: ["A", "B", "C", "D", null], default: null },
    isCorrect: { type: Boolean, default: false },
  },
  { _id: false }
);

const testResultSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subject: { type: String, required: true, index: true },
    // chapter === "Full Subject" for the full-subject 100-question test
    chapter: { type: String, required: true, index: true },
    testType: { type: String, enum: ["chapter", "full_subject"], default: "chapter" },
    totalQuestions: { type: Number, required: true },
    answers: [answerSchema],
    score: { type: Number, required: true, default: 0 },
    correctCount: { type: Number, default: 0 },
    wrongCount: { type: Number, default: 0 },
    unattemptedCount: { type: Number, default: 0 },
    // Pass threshold rule: chapter mark below 30 => must reappear
    status: { type: String, enum: ["passed", "reappear"], default: "passed" },
    startedAt: { type: Date, required: true },
    finishedAt: { type: Date, required: true },
    durationSeconds: { type: Number },
  },
  { timestamps: true }
);

testResultSchema.index({ student: 1, subject: 1, chapter: 1, createdAt: -1 });

export default mongoose.model("TestResult", testResultSchema);
