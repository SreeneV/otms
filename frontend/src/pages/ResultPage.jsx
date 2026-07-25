import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api/axios";

const ResultPage = () => {
  const { id } = useParams();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/tests/${id}`)
      .then((res) => setResult(res.data.result))
      .catch((err) => setError(err.response?.data?.message || "Failed to load result"));
  }, [id]);

  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  const downloadReport = async () => {
    setDownloading(true);
    setDownloadError("");
    try {
      const res = await api.get(`/tests/${id}/pdf`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `result_${result.subject}_${result.chapter}.pdf`.replace(/[^a-zA-Z0-9._-]+/g, "_");
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError("Failed to download PDF report");
    } finally {
      setDownloading(false);
    }
  };

  if (error) return <div className="page-container error-banner">{error}</div>;
  if (!result) return <div className="page-container">Loading result...</div>;

  return (
    <div className="page-container result-page">
      <h2>Test Result</h2>
      <div className="result-summary">
        <div><strong>Subject:</strong> {result.subject}</div>
        <div><strong>Chapter:</strong> {result.chapter}</div>
        <div><strong>Score:</strong> {result.score} / {result.totalQuestions}</div>
        <div><strong>Correct:</strong> {result.correctCount}</div>
        <div><strong>Wrong:</strong> {result.wrongCount}</div>
        <div><strong>Unattempted:</strong> {result.unattemptedCount}</div>
      </div>

      {result.status === "reappear" ? (
        <div className="reappear-banner">
          Your score is below 30. This chapter is marked as <strong>Unattended</strong> and you must reappear for the test.
        </div>
      ) : (
        <div className="pass-banner">You have successfully passed this test.</div>
      )}

      {downloadError && <div className="error-banner">{downloadError}</div>}

      <div className="result-actions">
        <button onClick={downloadReport} disabled={downloading}>
          {downloading ? "Preparing PDF..." : "Download Report (PDF)"}
        </button>
        <Link to="/subjects" className="link-btn">Back to Subjects</Link>
      </div>

      <h3>Question-wise Review</h3>
      <div className="review-list">
        {result.answers.map((a, idx) => (
          <div key={idx} className={"review-item " + (a.isCorrect ? "correct" : "wrong")}>
            <p className="review-question">
              {idx + 1}. {a.questionText}
            </p>
            <div className="review-options">
              {["A", "B", "C", "D"].map((key) => {
                const text = a[`option${key}`];
                const isCorrectOption = key === a.correctOption;
                const isSelected = key === a.selectedOption;
                let cls = "review-option";
                if (isCorrectOption) cls += " correct-option"; // Blue
                if (isSelected && !isCorrectOption) cls += " wrong-option"; // Orange
                return (
                  <div key={key} className={cls}>
                    {key}. {text} {isSelected ? "(Your answer)" : ""}
                  </div>
                );
              })}
              {!a.selectedOption && <div className="not-attempted">Not Attempted</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ResultPage;
