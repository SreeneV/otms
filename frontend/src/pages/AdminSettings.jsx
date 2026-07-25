import { useEffect, useState } from "react";
import api from "../api/axios";

const TIMER_OPTIONS = [
  { label: "None (no time limit)", value: 0 },
  { label: "15 minutes", value: 15 },
  { label: "30 minutes", value: 30 },
  { label: "45 minutes", value: 45 },
  { label: "60 minutes", value: 60 },
];

const AdminSettings = () => {
  const [timerMinutes, setTimerMinutes] = useState(0);
  const [chapterQuestionCount, setChapterQuestionCount] = useState(50);
  const [fullSubjectQuestionCount, setFullSubjectQuestionCount] = useState(100);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/settings")
      .then((res) => {
        setTimerMinutes(res.data.testTimerMinutes);
        setChapterQuestionCount(res.data.chapterQuestionCount);
        setFullSubjectQuestionCount(res.data.fullSubjectQuestionCount);
      })
      .catch(() => setError("Failed to load settings"))
      .finally(() => setLoading(false));
  }, []);

  const saveSettings = async () => {
    setError("");

    const chapterCount = Number(chapterQuestionCount);
    const fullSubjectCount = Number(fullSubjectQuestionCount);
    if (!Number.isInteger(chapterCount) || chapterCount < 1) {
      setError("Questions per chapter test must be a whole number of 1 or more");
      return;
    }
    if (!Number.isInteger(fullSubjectCount) || fullSubjectCount < 1) {
      setError("Questions per full subject test must be a whole number of 1 or more");
      return;
    }

    setSaving(true);
    setMessage("");
    try {
      const res = await api.put("/settings", {
        testTimerMinutes: timerMinutes,
        chapterQuestionCount: chapterCount,
        fullSubjectQuestionCount: fullSubjectCount,
      });
      setMessage(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <h2>Test Settings</h2>

      {message && <div className="info-banner">{message}</div>}
      {error && <div className="error-banner">{error}</div>}

      {loading ? (
        <p>Loading...</p>
      ) : (
        <div className="settings-card">
          <label className="settings-label">Test Duration</label>
          <p className="muted">
            Choose how much time students get to complete a test once they start it. Applies to both
            chapter and full-subject tests. Only affects tests started after saving.
          </p>
          <div className="timer-options">
            {TIMER_OPTIONS.map((opt) => (
              <label key={opt.value} className="timer-option">
                <input
                  type="radio"
                  name="timerMinutes"
                  value={opt.value}
                  checked={timerMinutes === opt.value}
                  onChange={() => setTimerMinutes(opt.value)}
                />
                {opt.label}
              </label>
            ))}
          </div>

          <label className="settings-label">Questions Per Test</label>
          <p className="muted">
            How many questions a student must answer for each test type. Make sure each chapter/subject
            has comfortably more questions than these numbers in the question bank, so repeat attempts
            and retakes can still get fresh questions.
          </p>

          <label>Questions per Chapter Test</label>
          <input
            type="number"
            min="1"
            value={chapterQuestionCount}
            onChange={(e) => setChapterQuestionCount(e.target.value)}
          />

          <label>Questions per Full Subject Test</label>
          <input
            type="number"
            min="1"
            value={fullSubjectQuestionCount}
            onChange={(e) => setFullSubjectQuestionCount(e.target.value)}
          />

          <button onClick={saveSettings} disabled={saving}>
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminSettings;
