import express from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import PDFDocument from "pdfkit";
import Question from "../models/Question.js";
import TestResult from "../models/TestResult.js";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";
import { pickRandom, shuffleArray } from "../utils/shuffle.js";
import { getOrCreateSettings } from "../models/Settings.js";

const router = express.Router();

const PASS_MARK = 30;

// Collects every question ID this student has already been given, for a subject,
// across all of their past attempts (chapter tests AND full-subject tests).
// Used so that repeat attempts (e.g. reappearing after a fail) get fresh questions
// wherever the question bank allows it.
const getSeenQuestionIds = async (studentId, subject) => {
  const priorResults = await TestResult.find({ student: studentId, subject }).select("answers.question");
  const seen = new Set();
  priorResults.forEach((r) => r.answers.forEach((a) => seen.add(a.question.toString())));
  return seen;
};

// @route POST /api/tests/start
// body: { subject, chapter }  chapter === "Full Subject" triggers the full-subject test
router.post("/start", protect, async (req, res) => {
  try {
    const { subject, chapter } = req.body;
    if (!subject || !chapter) {
      return res.status(400).json({ message: "subject and chapter are required" });
    }

    // Question counts are admin-configurable (Settings), not hardcoded - fetched
    // up front here so both the pool-sizing logic and the token-expiry buffer
    // below can use the same settings document.
    const settings = await getOrCreateSettings();

    let testType = "chapter";
    let count = settings.chapterQuestionCount;
    const baseQuery = { subject };

    if (chapter === "Full Subject") {
      testType = "full_subject";
      count = settings.fullSubjectQuestionCount;
    } else {
      baseQuery.chapter = chapter;
    }

    const seenIds = await getSeenQuestionIds(req.user._id, subject);
    const unseenPool = await Question.find({ ...baseQuery, _id: { $nin: Array.from(seenIds) } });

    let pool = unseenPool;
    let repeatsUsed = false;

    // Only fall back to previously-seen questions if there aren't enough fresh ones
    // to fill the test - this is the only case where a repeat is unavoidable.
    if (unseenPool.length < count) {
      repeatsUsed = true;
      const seenPool = await Question.find({ ...baseQuery, _id: { $in: Array.from(seenIds) } });
      pool = unseenPool.concat(seenPool);
    }

    if (!pool.length) {
      return res.status(404).json({ message: "No questions found for this selection" });
    }

    // Randomly select + shuffle -> unique order/set per student per attempt
    const selected = pickRandom(pool, count);
    const shuffledQuestions = shuffleArray(selected).map((q) => ({
      questionId: q._id,
      questionText: q.questionText,
      // Shuffle option display order too, keeping track of correct answer mapping
      options: shuffleArray([
        { key: "A", text: q.optionA },
        { key: "B", text: q.optionB },
        { key: "C", text: q.optionC },
        { key: "D", text: q.optionD },
      ]),
      correctOption: q.correctOption,
    }));

    // Issue a fresh session token here, scoped to comfortably outlast this test's
    // own timer (plus a submission buffer). Without this, if the student's existing
    // JWT happened to expire around the same moment the test timer runs out, the
    // auto-submit request itself would be rejected as unauthorized and the result
    // would never be saved - this guarantees a valid token for the whole attempt.
    const minValidMinutes = settings.testTimerMinutes > 0 ? settings.testTimerMinutes + 15 : 120;
    const testToken = jwt.sign({ id: req.user._id, role: req.user.role }, process.env.JWT_SECRET, {
      expiresIn: `${minValidMinutes}m`,
    });

    res.json({
      subject,
      chapter,
      testType,
      startedAt: new Date(),
      totalQuestions: shuffledQuestions.length,
      questions: shuffledQuestions,
      repeatsUsed, // true only if the question bank didn't have enough unseen questions
      timerMinutes: settings.testTimerMinutes, // 0 = no timer, locked in at test start time
      token: testToken, // refreshed token, valid through the end of this test
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to start test", error: err.message });
  }
});

// @route POST /api/tests/submit
// body: { subject, chapter, testType, startedAt, answers: [{questionId, selectedOption}] }
router.post("/submit", protect, async (req, res) => {
  try {
    const { subject, chapter, testType, startedAt, answers } = req.body;
    if (!subject || !chapter || !Array.isArray(answers)) {
      return res.status(400).json({ message: "Invalid submission payload" });
    }

    const questionIds = answers.map((a) => a.questionId);
    const questions = await Question.find({ _id: { $in: questionIds } });
    const qMap = new Map(questions.map((q) => [q._id.toString(), q]));

    let correctCount = 0;
    let wrongCount = 0;
    let unattemptedCount = 0;

    const gradedAnswers = answers.map((a) => {
      const q = qMap.get(a.questionId);
      if (!q) return null;
      const selected = a.selectedOption || null;
      const isCorrect = selected != null && selected === q.correctOption;
      if (selected == null) unattemptedCount += 1;
      else if (isCorrect) correctCount += 1;
      else wrongCount += 1;

      return {
        question: q._id,
        questionText: q.questionText,
        optionA: q.optionA,
        optionB: q.optionB,
        optionC: q.optionC,
        optionD: q.optionD,
        correctOption: q.correctOption,
        selectedOption: selected,
        isCorrect,
      };
    }).filter(Boolean);

    const score = correctCount; // 1 mark per question
    const status = score < PASS_MARK ? "reappear" : "passed";
    const finishedAt = new Date();
    const started = startedAt ? new Date(startedAt) : finishedAt;

    const result = await TestResult.create({
      student: req.user._id,
      subject,
      chapter,
      testType: testType === "full_subject" ? "full_subject" : "chapter",
      totalQuestions: gradedAnswers.length,
      answers: gradedAnswers,
      score,
      correctCount,
      wrongCount,
      unattemptedCount,
      status,
      startedAt: started,
      finishedAt,
      durationSeconds: Math.round((finishedAt - started) / 1000),
    });

    // Mark chapter as completed (for unlocking Full Subject) only if passed
    if (status === "passed" && testType !== "full_subject") {
      const current = req.user.completedChapters.get(subject) || [];
      if (!current.includes(chapter)) {
        current.push(chapter);
        req.user.completedChapters.set(subject, current);
        await req.user.save();
      }
    }

    res.status(201).json({ result });
  } catch (err) {
    res.status(500).json({ message: "Failed to submit test", error: err.message });
  }
});

// @route GET /api/tests/full-subject-status?subject=Physics
// Returns whether all chapters for a subject are completed (unlocks Full Subject test)
router.get("/full-subject-status", protect, async (req, res) => {
  const { subject } = req.query;
  if (!subject) return res.status(400).json({ message: "subject is required" });

  const allChapters = await Question.distinct("chapter", { subject });
  const completed = req.user.completedChapters.get(subject) || [];
  const unlocked = allChapters.length > 0 && allChapters.every((c) => completed.includes(c));

  res.json({ allChapters, completedChapters: completed, unlocked });
});

// @route GET /api/tests/my-results
router.get("/my-results", protect, async (req, res) => {
  const results = await TestResult.find({ student: req.user._id }).sort({ createdAt: -1 });
  res.json({ results });
});

// @route GET /api/tests/:id/pdf  - downloadable PDF version of a student's result report
router.get("/:id/pdf", protect, async (req, res) => {
  try {
    const result = await TestResult.findById(req.params.id).populate(
      "student",
      "name email mobile school state district"
    );
    if (!result) return res.status(404).json({ message: "Result not found" });
    if (result.student._id.toString() !== req.user._id.toString() && req.user.role !== "admin") {
      return res.status(403).json({ message: "Not authorized to view this result" });
    }

    const safeName = `result_${result.subject}_${result.chapter}`.replace(/[^a-z0-9]+/gi, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=${safeName}.pdf`);

    const doc = new PDFDocument({ margin: 40, size: "A4" });
    doc.pipe(res);

    doc.fontSize(18).fillColor("#1f3a5f").text("Online Test Management System", { align: "center" });
    doc.fontSize(13).fillColor("#000").text("Test Result Report", { align: "center" });
    doc.moveDown();

    doc.fontSize(10).fillColor("#000");
    doc.text(`Student: ${result.student.name}`);
    doc.text(`Email: ${result.student.email}    Mobile: ${result.student.mobile}`);
    doc.text(`School: ${result.student.school}    State: ${result.student.state}    District: ${result.student.district}`);
    doc.moveDown(0.5);
    doc.text(
      `Subject: ${result.subject}    Chapter: ${result.chapter}    Type: ${
        result.testType === "full_subject" ? "Full Subject" : "Chapter"
      }`
    );
    doc.text(`Date: ${result.createdAt.toLocaleString()}`);
    doc.moveDown();

    doc.fontSize(12).fillColor("#1f3a5f").text("Summary", { underline: true });
    doc.fontSize(10).fillColor("#000");
    doc.text(`Total Questions: ${result.totalQuestions}`);
    doc.text(`Score: ${result.score} / ${result.totalQuestions}`);
    doc.text(`Correct: ${result.correctCount}    Wrong: ${result.wrongCount}    Unattempted: ${result.unattemptedCount}`);
    doc.fillColor(result.status === "passed" ? "#2f855a" : "#c05621");
    doc.text(`Status: ${result.status === "passed" ? "Passed" : "Reappear (score below 30)"}`);
    doc.fillColor("#000");
    doc.moveDown();

    doc.fontSize(12).fillColor("#1f3a5f").text("Question-wise Review", { underline: true });
    doc.moveDown(0.3);

    result.answers.forEach((a, idx) => {
      if (doc.y > 700) doc.addPage();

      doc.fontSize(10).fillColor("#000").text(`${idx + 1}. ${a.questionText}`, { width: 500 });

      const options = [
        { key: "A", text: a.optionA },
        { key: "B", text: a.optionB },
        { key: "C", text: a.optionC },
        { key: "D", text: a.optionD },
      ];

      options.forEach((opt) => {
        let color = "#000";
        let marker = "   ";
        if (opt.key === a.correctOption) {
          color = "#2b6cb0"; // blue - correct answer
          marker = " * ";
        }
        if (opt.key === a.selectedOption && opt.key !== a.correctOption) {
          color = "#dd6b20"; // orange - student's wrong selection
        }
        doc.fontSize(9).fillColor(color).text(`${marker}${opt.key}. ${opt.text}`, { indent: 15 });
      });

      if (!a.selectedOption) {
        doc.fontSize(9).fillColor("#a0aec0").text("   Not Attempted", { indent: 15 });
      }

      doc.fillColor("#000");
      doc.moveDown(0.5);
    });

    doc.end();
  } catch (err) {
    res.status(500).json({ message: "Failed to generate PDF", error: err.message });
  }
});

// @route GET /api/tests/:id  - full result detail (for the Finished/result screen)
router.get("/:id", protect, async (req, res) => {
  const result = await TestResult.findById(req.params.id);
  if (!result) return res.status(404).json({ message: "Result not found" });
  if (result.student.toString() !== req.user._id.toString() && req.user.role !== "admin") {
    return res.status(403).json({ message: "Not authorized to view this result" });
  }
  res.json({ result });
});

export default router;
