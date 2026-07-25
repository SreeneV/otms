import { useEffect, useState } from "react";
import api from "../api/axios";

const emptyDraft = {
  subject: "",
  chapter: "",
  questionText: "",
  optionA: "",
  optionB: "",
  optionC: "",
  optionD: "",
  correctOption: "A",
  difficulty: "Medium",
};

const AdminQuestions = () => {
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [filterSubject, setFilterSubject] = useState("");
  const [filterChapter, setFilterChapter] = useState("");

  const [questions, setQuestions] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [deletingId, setDeletingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Multi-select state
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [confirmChapterDelete, setConfirmChapterDelete] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  useEffect(() => {
    api.get("/questions/subjects").then((res) => setSubjects(res.data.subjects));
  }, []);

  useEffect(() => {
    if (!filterSubject) {
      setChapters([]);
      setFilterChapter("");
      return;
    }
    api
      .get(`/questions/chapters?subject=${encodeURIComponent(filterSubject)}`)
      .then((res) => setChapters(res.data.chapters));
  }, [filterSubject]);

  const loadQuestions = (targetPage = 1) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: targetPage, limit: 20 });
    if (filterSubject) params.append("subject", filterSubject);
    if (filterChapter) params.append("chapter", filterChapter);

    api
      .get(`/questions?${params.toString()}`)
      .then((res) => {
        setQuestions(res.data.questions);
        setTotal(res.data.total);
        setPage(res.data.page);
        setPages(res.data.pages || 1);
        setSelectedIds(new Set()); // clear selection whenever the list changes
      })
      .catch((err) => setError(err.response?.data?.message || "Failed to load questions"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadQuestions(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterSubject, filterChapter]);

  const startEdit = (q) => {
    setEditingId(q._id);
    setMessage("");
    setError("");
    setDraft({
      subject: q.subject,
      chapter: q.chapter,
      questionText: q.questionText,
      optionA: q.optionA,
      optionB: q.optionB,
      optionC: q.optionC,
      optionD: q.optionD,
      correctOption: q.correctOption,
      difficulty: q.difficulty || "Medium",
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(emptyDraft);
  };

  const saveEdit = async (id) => {
    setError("");
    setMessage("");
    try {
      await api.put(`/questions/${id}`, draft);
      setMessage("Question updated successfully");
      setEditingId(null);
      loadQuestions(page);
    } catch (err) {
      setError(err.response?.data?.message || "Update failed");
    }
  };

  const confirmDelete = (id) => setDeletingId(id);
  const cancelDelete = () => setDeletingId(null);

  const doDelete = async (id) => {
    setError("");
    setMessage("");
    try {
      await api.delete(`/questions/${id}`);
      setMessage("Question deleted");
      setDeletingId(null);
      const nextPage = questions.length === 1 && page > 1 ? page - 1 : page;
      loadQuestions(nextPage);
    } catch (err) {
      setError(err.response?.data?.message || "Delete failed");
    }
  };

  // ---- Multi-select helpers ----
  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allOnPageSelected = questions.length > 0 && questions.every((q) => selectedIds.has(q._id));

  const toggleSelectAllOnPage = () => {
    setSelectedIds((prev) => {
      if (allOnPageSelected) {
        const next = new Set(prev);
        questions.forEach((q) => next.delete(q._id));
        return next;
      }
      const next = new Set(prev);
      questions.forEach((q) => next.add(q._id));
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const doBulkDelete = async () => {
    setError("");
    setMessage("");
    setBulkDeleting(true);
    try {
      const res = await api.delete("/questions/bulk", { data: { ids: Array.from(selectedIds) } });
      setMessage(res.data.message);
      setConfirmBulkDelete(false);
      setSelectedIds(new Set());
      loadQuestions(1);
    } catch (err) {
      setError(err.response?.data?.message || "Bulk delete failed");
    } finally {
      setBulkDeleting(false);
    }
  };

  const doChapterDelete = async () => {
    setError("");
    setMessage("");
    setBulkDeleting(true);
    try {
      const res = await api.delete("/questions/chapter", {
        data: { subject: filterSubject, chapter: filterChapter },
      });
      setMessage(res.data.message);
      setConfirmChapterDelete(false);
      setSelectedIds(new Set());
      setFilterChapter(""); // chapter no longer has questions; reset chapter filter
      loadQuestions(1);
    } catch (err) {
      setError(err.response?.data?.message || "Chapter delete failed");
    } finally {
      setBulkDeleting(false);
    }
  };

  return (
    <div className="page-container">
      <h2>Manage Questions</h2>
      <p className="muted">View, edit, and delete questions from the question bank.</p>

      <div className="filter-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)" }}>
        <div>
          <label>Subject</label>
          <select value={filterSubject} onChange={(e) => setFilterSubject(e.target.value)}>
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label>Chapter</label>
          <select
            value={filterChapter}
            onChange={(e) => setFilterChapter(e.target.value)}
            disabled={!filterSubject}
          >
            <option value="">All Chapters</option>
            {chapters.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {message && <div className="info-banner">{message}</div>}
      {error && <div className="error-banner">{error}</div>}

      <div className="manage-toolbar">
        <p className="muted">{total} question(s) found</p>

        <div className="toolbar-actions">
          {filterSubject && filterChapter && (
            confirmChapterDelete ? (
              <span className="delete-confirm">
                Delete ALL {total} question(s) in <strong>{filterSubject} - {filterChapter}</strong>?
                <button className="danger-btn" disabled={bulkDeleting} onClick={doChapterDelete}>
                  {bulkDeleting ? "Deleting..." : "Yes, Delete Chapter"}
                </button>
                <button className="cancel-btn" onClick={() => setConfirmChapterDelete(false)}>Cancel</button>
              </span>
            ) : (
              <button className="danger-btn" onClick={() => setConfirmChapterDelete(true)}>
                Delete Entire Chapter ({total})
              </button>
            )
          )}
        </div>
      </div>

      {questions.length > 0 && (
        <div className="select-toolbar">
          <label className="select-all-label">
            <input type="checkbox" checked={allOnPageSelected} onChange={toggleSelectAllOnPage} />
            Select all on this page
          </label>

          {selectedIds.size > 0 && (
            <>
              <span className="muted">{selectedIds.size} selected</span>
              {confirmBulkDelete ? (
                <span className="delete-confirm">
                  Delete {selectedIds.size} selected question(s)?
                  <button className="danger-btn" disabled={bulkDeleting} onClick={doBulkDelete}>
                    {bulkDeleting ? "Deleting..." : "Yes, Delete"}
                  </button>
                  <button className="cancel-btn" onClick={() => setConfirmBulkDelete(false)}>Cancel</button>
                </span>
              ) : (
                <>
                  <button className="danger-btn" onClick={() => setConfirmBulkDelete(true)}>
                    Delete Selected ({selectedIds.size})
                  </button>
                  <button className="cancel-btn" onClick={clearSelection}>Clear Selection</button>
                </>
              )}
            </>
          )}
        </div>
      )}

      {loading ? (
        <p>Loading...</p>
      ) : (
        <div className="question-manage-list">
          {questions.map((q) => (
            <div key={q._id} className={"question-manage-card" + (selectedIds.has(q._id) ? " selected-card" : "")}>
              {editingId === q._id ? (
                <div className="question-edit-form">
                  <div className="edit-row">
                    <div>
                      <label>Subject</label>
                      <input
                        value={draft.subject}
                        onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                      />
                    </div>
                    <div>
                      <label>Chapter</label>
                      <input
                        value={draft.chapter}
                        onChange={(e) => setDraft({ ...draft, chapter: e.target.value })}
                      />
                    </div>
                    <div>
                      <label>Difficulty</label>
                      <select
                        value={draft.difficulty}
                        onChange={(e) => setDraft({ ...draft, difficulty: e.target.value })}
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                      </select>
                    </div>
                  </div>

                  <label>Question Text</label>
                  <textarea
                    rows={2}
                    value={draft.questionText}
                    onChange={(e) => setDraft({ ...draft, questionText: e.target.value })}
                  />

                  <div className="edit-options-grid">
                    {["A", "B", "C", "D"].map((key) => (
                      <div key={key}>
                        <label>Option {key}</label>
                        <input
                          value={draft[`option${key}`]}
                          onChange={(e) => setDraft({ ...draft, [`option${key}`]: e.target.value })}
                        />
                      </div>
                    ))}
                  </div>

                  <label>Correct Option</label>
                  <select
                    value={draft.correctOption}
                    onChange={(e) => setDraft({ ...draft, correctOption: e.target.value })}
                  >
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                    <option value="D">D</option>
                  </select>

                  <div className="edit-actions">
                    <button className="save-btn" onClick={() => saveEdit(q._id)}>Save</button>
                    <button className="cancel-btn" onClick={cancelEdit}>Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="question-manage-header">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(q._id)}
                      onChange={() => toggleSelect(q._id)}
                      className="row-checkbox"
                    />
                    <span className="tag">{q.subject}</span>
                    <span className="tag">{q.chapter}</span>
                    <span className="tag">{q.difficulty}</span>
                  </div>
                  <p className="question-manage-text">{q.questionText}</p>
                  <div className="question-manage-options">
                    {["A", "B", "C", "D"].map((key) => (
                      <div
                        key={key}
                        className={"manage-option" + (q.correctOption === key ? " correct-option" : "")}
                      >
                        {key}. {q[`option${key}`]}
                      </div>
                    ))}
                  </div>

                  {deletingId === q._id ? (
                    <div className="delete-confirm">
                      <span>Delete this question permanently?</span>
                      <button className="danger-btn" onClick={() => doDelete(q._id)}>Yes, Delete</button>
                      <button className="cancel-btn" onClick={cancelDelete}>Cancel</button>
                    </div>
                  ) : (
                    <div className="question-manage-actions">
                      <button onClick={() => startEdit(q)}>Edit</button>
                      <button className="danger-btn" onClick={() => confirmDelete(q._id)}>Delete</button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
          {questions.length === 0 && <p>No questions found for this filter.</p>}
        </div>
      )}

      {pages > 1 && (
        <div className="pagination">
          <button disabled={page <= 1} onClick={() => loadQuestions(page - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button disabled={page >= pages} onClick={() => loadQuestions(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
};

export default AdminQuestions;
