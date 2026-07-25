import express from "express";
import Settings, { getOrCreateSettings } from "../models/Settings.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();

const ALLOWED_TIMER_MINUTES = [0, 15, 30, 45, 60];
const MIN_QUESTION_COUNT = 1;
const MAX_CHAPTER_QUESTION_COUNT = 500;
const MAX_FULL_SUBJECT_QUESTION_COUNT = 1000;

// @route GET /api/settings  - any signed-in user (students need this to show the
// test timer and to know how many questions a test will contain before starting)
router.get("/", protect, async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({
      testTimerMinutes: settings.testTimerMinutes,
      chapterQuestionCount: settings.chapterQuestionCount,
      fullSubjectQuestionCount: settings.fullSubjectQuestionCount,
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to load settings", error: err.message });
  }
});

// @route PUT /api/settings  - admin only
// body: { testTimerMinutes?, chapterQuestionCount?, fullSubjectQuestionCount? }
// Any subset of fields can be sent - only the ones present are validated/updated.
router.put("/", protect, adminOnly, async (req, res) => {
  try {
    const { testTimerMinutes, chapterQuestionCount, fullSubjectQuestionCount } = req.body;
    const updates = {};

    if (testTimerMinutes !== undefined) {
      const minutes = Number(testTimerMinutes);
      if (!ALLOWED_TIMER_MINUTES.includes(minutes)) {
        return res.status(400).json({ message: "testTimerMinutes must be one of 0, 15, 30, 45, 60" });
      }
      updates.testTimerMinutes = minutes;
    }

    if (chapterQuestionCount !== undefined) {
      const count = Number(chapterQuestionCount);
      if (!Number.isInteger(count) || count < MIN_QUESTION_COUNT || count > MAX_CHAPTER_QUESTION_COUNT) {
        return res.status(400).json({
          message: `chapterQuestionCount must be a whole number between ${MIN_QUESTION_COUNT} and ${MAX_CHAPTER_QUESTION_COUNT}`,
        });
      }
      updates.chapterQuestionCount = count;
    }

    if (fullSubjectQuestionCount !== undefined) {
      const count = Number(fullSubjectQuestionCount);
      if (
        !Number.isInteger(count) ||
        count < MIN_QUESTION_COUNT ||
        count > MAX_FULL_SUBJECT_QUESTION_COUNT
      ) {
        return res.status(400).json({
          message: `fullSubjectQuestionCount must be a whole number between ${MIN_QUESTION_COUNT} and ${MAX_FULL_SUBJECT_QUESTION_COUNT}`,
        });
      }
      updates.fullSubjectQuestionCount = count;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: "No valid settings provided" });
    }

    const settings = await Settings.findOneAndUpdate({ key: "global" }, updates, {
      new: true,
      upsert: true,
    });

    res.json({
      message: "Settings updated",
      testTimerMinutes: settings.testTimerMinutes,
      chapterQuestionCount: settings.chapterQuestionCount,
      fullSubjectQuestionCount: settings.fullSubjectQuestionCount,
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to update settings", error: err.message });
  }
});

export default router;
