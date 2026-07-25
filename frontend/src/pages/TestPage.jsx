import { useEffect, useRef, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import api from "../api/axios";
import activeTestSession from "../utils/activeTestSession";
import { useTestLockdown } from "../hooks/useTestLockdown";

const formatTime = (totalSeconds) => {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const s = Math.floor(totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
};

const TestPage = () => {
  const [params] = useSearchParams();
  const subject = params.get("subject");
  const chapter = params.get("chapter");
  const navigate = useNavigate();

  const [testMeta, setTestMeta] = useState(null); // { testType, startedAt, totalQuestions, timerMinutes }
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({}); // { questionId: 'A' | 'B' | 'C' | 'D' }
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [timeUp, setTimeUp] = useState(false);
  const startedAtRef = useRef(null);
  const handleFinishRef = useRef();

  useEffect(() => {
    if (!subject || !chapter) {
      navigate("/subjects");
      return;
    }
    api
      .post("/tests/start", { subject, chapter })
      .then((res) => {
        setQuestions(res.data.questions);
        setTestMeta(res.data);
        startedAtRef.current = res.data.startedAt;
        // The server issues a fresh token here, valid through the end of this
        // test, so a long timer (or an idle/session auto-submit) can never be
        // blocked by the old token expiring mid-test.
        if (res.data.token) {
          localStorage.setItem("token", res.data.token);
        }
      })
      .catch((err) => setError(err.response?.data?.message || "Failed to load test"))
      .finally(() => setLoading(false));
  }, [subject, chapter, navigate]);

  // Start the countdown once the test has loaded, only if the admin has set a timer.
  useEffect(() => {
    if (!testMeta || !testMeta.timerMinutes) return undefined;

    setSecondsLeft(testMeta.timerMinutes * 60);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null) return prev;
        if (prev <= 1) {
          clearInterval(interval);
          setTimeUp(true);
          handleFinishRef.current?.(true); // auto-submit whatever was answered
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [testMeta]);

  const handleSelect = (questionId, optionKey) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionKey }));
  };

  const answeredCount = Object.keys(answers).length;
  const allAnswered = questions.length > 0 && answeredCount === questions.length;

  const handleFinish = async (forced = false) => {
    if (submitting) return;
    if (!forced && !allAnswered) {
      setError(`Please answer all questions. ${questions.length - answeredCount} remaining.`);
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        subject,
        chapter,
        testType: testMeta.testType,
        startedAt: startedAtRef.current,
        answers: questions.map((q) => ({
          questionId: q.questionId,
          selectedOption: answers[q.questionId] || null,
        })),
      };
      const res = await api.post("/tests/submit", payload);
      navigate(`/result/${res.data.result._id}`);
    } catch (err) {
      setError(err.response?.data?.message || "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  // Always keep the ref pointing at the latest handleFinish so the timer's
  // auto-submit call (created once, in an earlier effect) never uses stale state.
  useEffect(() => {
    handleFinishRef.current = handleFinish;
  });

  // Let the idle-timeout / logout logic know a test is in progress, so it can
  // ask us to save the currently-attended answers before the session ends,
  // instead of silently losing them.
  useEffect(() => {
    if (!testMeta || !questions.length) return undefined;

    activeTestSession.current = async () => {
      await handleFinishRef.current?.(true);
    };

    return () => {
      activeTestSession.current = null;
    };
  }, [testMeta, questions.length]);

  // Restricts mouse input to left-click only and warns before refresh/close,
  // for the duration of the test. Fullscreen and keyboard blocking are already
  // active for the whole login session (see App.jsx) and don't need repeating here.
  useTestLockdown(questions.length > 0);

  if (loading) return <div className="page-container">Loading test...</div>;
  if (error && !questions.length) return <div className="page-container error-banner">{error}</div>;
  if (!questions.length) return null;

  const currentQ = questions[currentIndex];

  return (
    <div className="page-container test-page">
      <div className="lockdown-banner">
        Test lockdown active: keyboard input is disabled and only the left mouse button (or a tap)
        will respond while this test is in progress.
      </div>

      <div className="test-header">
        <div>
          <span className="test-subject-badge">
            {testMeta?.testType === "full_subject" ? "Full Subject Test" : "Chapter Test"}
          </span>
          <h2>
            {subject} - {chapter}
          </h2>
        </div>
        <div className="test-header-right">
          {secondsLeft !== null && (
            <span className={"test-timer" + (secondsLeft <= 60 ? " timer-critical" : "")}>
              Time Left: {formatTime(secondsLeft)}
            </span>
          )}
          <span>
            Answered: {answeredCount}/{questions.length}
          </span>
        </div>
      </div>

      <div className="test-progress-track">
        <div
          className="test-progress-fill"
          style={{ width: `${questions.length ? (answeredCount / questions.length) * 100 : 0}%` }}
        />
      </div>

      {timeUp && (
        <div className="error-banner">Time's up! Your test has been submitted automatically.</div>
      )}

      {error && <div className="error-banner">{error}</div>}
      {testMeta?.repeatsUsed && (
        <div className="info-banner">
          Note: the question bank for this {testMeta.testType === "full_subject" ? "subject" : "chapter"} is
          limited, so a few previously-seen questions were included to complete this test.
        </div>
      )}

      <div className="test-body">
        <div className="question-nav">
          {questions.map((q, idx) => (
            <button
              key={q.questionId}
              className={
                "q-nav-btn " +
                (answers[q.questionId] ? "answered" : "unanswered") +
                (idx === currentIndex ? " active" : "")
              }
              onClick={() => setCurrentIndex(idx)}
            >
              {idx + 1}
            </button>
          ))}
        </div>

        <div className="question-panel" key={currentQ.questionId}>
          <p className="question-count">
            Question {currentIndex + 1} of {questions.length}
          </p>
          <h3 className="question-text">{currentQ.questionText}</h3>

          <div className="options-grid">
            {currentQ.options.map((opt) => {
              const selected = answers[currentQ.questionId] === opt.key;
              return (
                <button
                  key={opt.key}
                  className={"option-btn" + (selected ? " selected" : "")}
                  onClick={() => handleSelect(currentQ.questionId, opt.key)}
                >
                  <span className="option-key">{opt.key}</span>
                  <span>{opt.text}</span>
                </button>
              );
            })}
          </div>

          <div className="question-actions">
            <button
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            >
              Previous
            </button>
            <button
              disabled={currentIndex === questions.length - 1}
              onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <div className="finish-bar">
        <button className="finish-btn" onClick={() => handleFinish()} disabled={submitting}>
          {submitting ? "Submitting..." : "Finish Test"}
        </button>
      </div>
    </div>
  );
};

export default TestPage;
