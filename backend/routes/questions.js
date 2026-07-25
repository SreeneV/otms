import express from "express";
import multer from "multer";
import XLSX from "xlsx";
import { parse } from "csv-parse/sync";
import path from "path";
import Question from "../models/Question.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const REQUIRED_HEADERS = [
  "subject",
  "chapter",
  "questionText",
  "optionA",
  "optionB",
  "optionC",
  "optionD",
  "correctOption",
];

// @route GET /api/questions/subjects  -> distinct subjects
router.get("/subjects", protect, async (req, res) => {
  const subjects = await Question.distinct("subject");
  res.json({ subjects });
});

// @route GET /api/questions/chapters?subject=Physics
router.get("/chapters", protect, async (req, res) => {
  const { subject } = req.query;
  if (!subject) return res.status(400).json({ message: "subject is required" });
  const chapters = await Question.distinct("chapter", { subject });
  res.json({ chapters });
});

// @route GET /api/questions/template  -> download CSV template
router.get("/template", protect, adminOnly, (req, res) => {
  const header = REQUIRED_HEADERS.join(",");
  const example =
    "Physics,Laws of Motion,What is Newton's first law about?,Inertia,Momentum,Force,Energy,A";
  const csv = `${header}\n${example}\n`;
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=question_upload_template.csv");
  res.send(csv);
});

// Normalize a row (object with header keys) into a validated question doc or throw
const rowToQuestion = (row, index, uploadedBy) => {
  const missing = REQUIRED_HEADERS.filter((h) => row[h] === undefined || row[h] === "");
  if (missing.length) {
    throw new Error(`Row ${index + 2}: missing fields -> ${missing.join(", ")}`);
  }
  const correct = String(row.correctOption).trim().toUpperCase();
  if (!["A", "B", "C", "D"].includes(correct)) {
    throw new Error(`Row ${index + 2}: correctOption must be A, B, C, or D`);
  }
  return {
    subject: String(row.subject).trim(),
    chapter: String(row.chapter).trim(),
    questionText: String(row.questionText).trim(),
    optionA: String(row.optionA).trim(),
    optionB: String(row.optionB).trim(),
    optionC: String(row.optionC).trim(),
    optionD: String(row.optionD).trim(),
    correctOption: correct,
    difficulty: row.difficulty ? String(row.difficulty).trim() : "Medium",
    uploadedBy,
  };
};

// @route POST /api/questions/upload  (admin only) - multipart file field "file", .xlsx or .csv
router.post("/upload", protect, adminOnly, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    const ext = path.extname(req.file.originalname).toLowerCase();
    let rows = [];

    if (ext === ".csv") {
      rows = parse(req.file.buffer.toString("utf-8"), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } else if (ext === ".xlsx" || ext === ".xls") {
      const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
    } else {
      return res.status(400).json({ message: "Only .xlsx, .xls, or .csv files are supported" });
    }

    if (!rows.length) return res.status(400).json({ message: "File contains no data rows" });

    const questions = rows.map((row, i) => rowToQuestion(row, i, req.user._id));
    const inserted = await Question.insertMany(questions);

    res.status(201).json({
      message: `${inserted.length} questions uploaded successfully`,
      count: inserted.length,
    });
  } catch (err) {
    res.status(400).json({ message: "Upload failed", error: err.message });
  }
});

// @route GET /api/questions  (admin) list/filter questions
router.get("/", protect, adminOnly, async (req, res) => {
  const { subject, chapter, page = 1, limit = 50 } = req.query;
  const filter = {};
  if (subject) filter.subject = subject;
  if (chapter) filter.chapter = chapter;

  const skip = (Number(page) - 1) * Number(limit);
  const [questions, total] = await Promise.all([
    Question.find(filter).skip(skip).limit(Number(limit)).sort({ createdAt: -1 }),
    Question.countDocuments(filter),
  ]);
  res.json({ questions, total, page: Number(page), pages: Math.ceil(total / limit) });
});

// @route GET /api/questions/:id  (admin) - fetch a single question for editing
router.get("/:id", protect, adminOnly, async (req, res) => {
  const question = await Question.findById(req.params.id);
  if (!question) return res.status(404).json({ message: "Question not found" });
  res.json({ question });
});

// @route PUT /api/questions/:id  (admin) - update a question
router.put("/:id", protect, adminOnly, async (req, res) => {
  try {
    const {
      subject,
      chapter,
      questionText,
      optionA,
      optionB,
      optionC,
      optionD,
      correctOption,
      difficulty,
    } = req.body;

    const updates = {};
    if (subject !== undefined) updates.subject = String(subject).trim();
    if (chapter !== undefined) updates.chapter = String(chapter).trim();
    if (questionText !== undefined) updates.questionText = String(questionText).trim();
    if (optionA !== undefined) updates.optionA = String(optionA).trim();
    if (optionB !== undefined) updates.optionB = String(optionB).trim();
    if (optionC !== undefined) updates.optionC = String(optionC).trim();
    if (optionD !== undefined) updates.optionD = String(optionD).trim();
    if (difficulty !== undefined) updates.difficulty = String(difficulty).trim();

    if (correctOption !== undefined) {
      const correct = String(correctOption).trim().toUpperCase();
      if (!["A", "B", "C", "D"].includes(correct)) {
        return res.status(400).json({ message: "correctOption must be A, B, C, or D" });
      }
      updates.correctOption = correct;
    }

    // Ensure required fields aren't blanked out
    const requiredKeys = ["subject", "chapter", "questionText", "optionA", "optionB", "optionC", "optionD"];
    for (const key of requiredKeys) {
      if (key in updates && !updates[key]) {
        return res.status(400).json({ message: `${key} cannot be empty` });
      }
    }

    const question = await Question.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!question) return res.status(404).json({ message: "Question not found" });

    res.json({ message: "Question updated successfully", question });
  } catch (err) {
    res.status(400).json({ message: "Update failed", error: err.message });
  }
});

// @route DELETE /api/questions/bulk  (admin) - delete multiple selected questions
// body: { ids: ["...", "..."] }
router.delete("/bulk", protect, adminOnly, async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: "ids array is required" });
    }
    const result = await Question.deleteMany({ _id: { $in: ids } });
    res.json({ message: `${result.deletedCount} question(s) deleted`, deletedCount: result.deletedCount });
  } catch (err) {
    res.status(400).json({ message: "Bulk delete failed", error: err.message });
  }
});

// @route DELETE /api/questions/chapter  (admin) - delete every question in a subject+chapter
// body: { subject, chapter }
router.delete("/chapter", protect, adminOnly, async (req, res) => {
  try {
    const { subject, chapter } = req.body;
    if (!subject || !chapter) {
      return res.status(400).json({ message: "subject and chapter are required" });
    }
    const result = await Question.deleteMany({ subject, chapter });
    res.json({
      message: `${result.deletedCount} question(s) deleted from ${subject} - ${chapter}`,
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    res.status(400).json({ message: "Chapter delete failed", error: err.message });
  }
});

// @route DELETE /api/questions/:id  (admin)
router.delete("/:id", protect, adminOnly, async (req, res) => {
  const deleted = await Question.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ message: "Question not found" });
  res.json({ message: "Question deleted" });
});

export default router;
