import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import CustomSelect from "../components/CustomSelect";

const SubjectSelection = () => {
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedChapter, setSelectedChapter] = useState("");
  const [fullSubjectStatus, setFullSubjectStatus] = useState(null);
  const [myResults, setMyResults] = useState([]);
  const [error, setError] = useState("");
  const [settings, setSettings] = useState({ chapterQuestionCount: 50, fullSubjectQuestionCount: 100 });
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/questions/subjects").then((res) => setSubjects(res.data.subjects));
    api.get("/tests/my-results").then((res) => setMyResults(res.data.results));
    api.get("/settings").then((res) =>
      setSettings({
        chapterQuestionCount: res.data.chapterQuestionCount,
        fullSubjectQuestionCount: res.data.fullSubjectQuestionCount,
      })
    );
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
          <CustomSelect
            value={selectedSubject}
            onChange={setSelectedSubject}
            options={subjects}
            placeholder="-- Select Subject --"
          />
        </div>

        <div>
          <label>Chapter</label>
          <CustomSelect
            value={selectedChapter}
            onChange={setSelectedChapter}
            options={chapters}
            placeholder="-- Select Chapter --"
            disabled={!selectedSubject}
          />
        </div>

        <button
          onClick={() => startTest(selectedSubject, selectedChapter)}
          disabled={!selectedSubject || !selectedChapter}
        >
          Start Test ({settings.chapterQuestionCount} Questions)
        </button>
      </div>

      {selectedSubject && chapters.length > 0 && (
        <div className="chapter-grid">
          <h3>Chapters in {selectedSubject}</h3>
          <div className="chapter-cards">
            {chapters.map((c) => {
              const status = chapterStatus(selectedSubject, c);
              const cls = status === "passed" ? "chapter-card completed" : "chapter-card";
              return (
                <div key={c} className={cls} onClick={() => startTest(selectedSubject, c)}>
                  <span>{c}</span>
                  {status === "passed" && <small>Completed</small>}
                </div>
              );
            })}
          </div>

          <div className="full-subject-box">
            <h3>Full Subject Test ({settings.fullSubjectQuestionCount} Questions)</h3>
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
