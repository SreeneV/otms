import { useEffect, useState } from "react";
import api from "../api/axios";

const AdminReports = () => {
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);

  const [filters, setFilters] = useState({
    studentId: "",
    subject: "",
    chapter: "",
    period: "",
    from: "",
    to: "",
  });

  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get("/admin/students").then((res) => setStudents(res.data.students));
    api.get("/questions/subjects").then((res) => setSubjects(res.data.subjects));
  }, []);

  useEffect(() => {
    if (!filters.subject) {
      setChapters([]);
      return;
    }
    api
      .get(`/questions/chapters?subject=${encodeURIComponent(filters.subject)}`)
      .then((res) => setChapters(res.data.chapters));
  }, [filters.subject]);

  const buildQuery = () => {
    const q = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) q.append(k, v);
    });
    return q.toString();
  };

  const runReport = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/admin/reports?${buildQuery()}`);
      setResults(res.data.results);
      setTotal(res.data.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportCsv = async () => {
    const res = await api.get(`/admin/reports/export.csv?${buildQuery()}`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = "test_report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = async () => {
    const res = await api.get(`/admin/reports/export.pdf?${buildQuery()}`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = "test_report.pdf";
    a.click();
    URL.revokeObjectURL(url);
  };

  const [downloadingId, setDownloadingId] = useState(null);

  const downloadSingleResultPdf = async (result) => {
    setDownloadingId(result._id);
    try {
      const res = await api.get(`/tests/${result._id}/pdf`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      const safeName = `result_${result.subject}_${result.chapter}_${result.student?.name || "student"}`.replace(
        /[^a-zA-Z0-9._-]+/g,
        "_"
      );
      a.download = `${safeName}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingId(null);
    }
  };

  const updateFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));

  return (
    <div className="page-container">
      <h2>Reports</h2>

      <div className="filter-grid">
        <div>
          <label>Student</label>
          <select value={filters.studentId} onChange={(e) => updateFilter("studentId", e.target.value)}>
            <option value="">All Students</option>
            {students.map((s) => (
              <option key={s._id} value={s._id}>{s.name} ({s.mobile})</option>
            ))}
          </select>
        </div>

        <div>
          <label>Subject</label>
          <select value={filters.subject} onChange={(e) => updateFilter("subject", e.target.value)}>
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div>
          <label>Chapter</label>
          <select
            value={filters.chapter}
            onChange={(e) => updateFilter("chapter", e.target.value)}
            disabled={!filters.subject}
          >
            <option value="">All Chapters</option>
            {chapters.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label>Quick Period</label>
          <select
            value={filters.period}
            onChange={(e) => updateFilter("period", e.target.value)}
          >
            <option value="">Custom / All</option>
            <option value="day">Day (Today)</option>
            <option value="week">Week (Last 7 days)</option>
            <option value="month">Month (Last 30 days)</option>
          </select>
        </div>

        <div>
          <label>From Date</label>
          <input type="date" value={filters.from} onChange={(e) => updateFilter("from", e.target.value)} />
        </div>

        <div>
          <label>To Date</label>
          <input type="date" value={filters.to} onChange={(e) => updateFilter("to", e.target.value)} />
        </div>
      </div>

      <div className="report-actions">
        <button onClick={runReport}>Run Report</button>
        <button className="secondary-btn" onClick={exportCsv}>Export CSV</button>
        <button className="secondary-btn" onClick={exportPdf}>Export PDF</button>
      </div>

      <p className="muted">{total} result(s) found</p>

      {loading ? (
        <p>Loading...</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Subject</th>
              <th>Chapter</th>
              <th>Type</th>
              <th>Score</th>
              <th>Status</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => (
              <tr key={r._id}>
                <td>{r.student?.name} <br /><small>{r.student?.mobile}</small></td>
                <td>{r.subject}</td>
                <td>{r.chapter}</td>
                <td>{r.testType === "full_subject" ? "Full Subject" : "Chapter"}</td>
                <td>{r.score} / {r.totalQuestions}</td>
                <td>
                  <span className={r.status === "passed" ? "badge-passed" : "badge-reappear"}>
                    {r.status}
                  </span>
                </td>
                <td>{new Date(r.createdAt).toLocaleString()}</td>
                <td>
                  <button
                    className="secondary-btn small-btn"
                    disabled={downloadingId === r._id}
                    onClick={() => downloadSingleResultPdf(r)}
                  >
                    {downloadingId === r._id ? "..." : "Download PDF"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default AdminReports;
