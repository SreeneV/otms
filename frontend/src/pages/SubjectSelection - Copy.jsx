import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

const SubjectSelection = () => {
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedChapter, setSelectedChapter] = useState("");
  const [fullSubjectStatus, setFullSubjectStatus] = useState(null);
  const [myResults, setMyResults] = useState([]);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/questions/subjects").then((res) => setSubjects(res.data.subjects));
    api.get("/tests/my-results").then((res) => setMyResults(res.data.results));
  }, []);

  useEffect(() => {
    if (!selectedSubject) {
      setChapters([]);
      setSelectedChapter("");
      setFullSubjectStatus(null);
      return;
    }
    api.get(`/questions/chapters?subject=${encodeURIComponent(selectedSubject)}`).then((res) => {
      setChapters(res.data.chapters);
    });
    api
      .get(`/tests/full-subject-status?subject=${encodeURIComponent(selectedSubject)}`)
      .then((res) => setFullSubjectStatus(res.data));
  }, [selectedSubject]);

  // Determine per-chapter status: "completed" (passed), "reappear" (below 30 / unattended), or none
  const chapterStatus = (subject, chapter) => {
    const attempts = myResults
      .filter((r) => r.subject === subject && r.chapter === chapter && r.testType === "chapter")
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (!attempts.length) return null;
    return attempts[0].status; // "passed" | "reappear"
  };

  const startTest = (subject, chapter) => {
    if (!subject || !chapter) {
      setError("Please select both subject and chapter");
      return;
    }
    navigate(`/test?subject=${encodeURIComponent(subject)}&chapter=${encodeURIComponent(chapter)}`);
  };

  return (
    <div className="page-container">
      <h2>Select Subject &amp; Chapter</h2>
      {error && <div className="error-banner">{error}</div>}

      <div className="select-row">
        <div>
          <label>Subject</label>
          <select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
            <option value="">-- Select Subject --</option>
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div>
          <label>Chapter</label>
          <select
            value={selectedChapter}
            onChange={(e) => setSelectedChapter(e.target.value)}
            disabled={!selectedSubject}
          >
            <option value="">-- Select Chapter --</option>
            {chapters.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <button
          onClick={() => startTest(selectedSubject, selectedChapter)}
          disabled={!selectedSubject || !selectedChapter}
        >
          Start Test
        </button>
      </div>

      {selectedSubject && chapters.length > 0 && (
        <div className="chapter-grid">
          

          <div className="full-subject-box">
            <h3>Full Subject Test (100 Questions)</h3>
            {fullSubjectStatus?.unlocked ? (
              <button onClick={() => startTest(selectedSubject, "Full Subject")}>
                Start Full Subject Test
              </button>
            ) : (
              <p className="muted">
                Complete all chapters ({fullSubjectStatus?.completedChapters?.length || 0}/
                {fullSubjectStatus?.allChapters?.length || 0}) to unlock the Full Subject test.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SubjectSelection;
