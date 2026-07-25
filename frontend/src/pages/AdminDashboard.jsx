import { useEffect, useState } from "react";
import api from "../api/axios";

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [busyId, setBusyId] = useState(null); // student currently being activated/deactivated
  const [deletingId, setDeletingId] = useState(null); // student pending single delete confirm
  const [regeneratingId, setRegeneratingId] = useState(null); // single-row "New Password"

  const [selectedIds, setSelectedIds] = useState(new Set());
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [confirmGenerateAll, setConfirmGenerateAll] = useState(false);
  const [confirmGenerateSelected, setConfirmGenerateSelected] = useState(false);
  const [generating, setGenerating] = useState(false);

  const loadStudents = () => {
    setLoading(true);
    api
      .get("/admin/students")
      .then((res) => setStudents(res.data.students))
      .catch((err) => setError(err.response?.data?.message || "Failed to load students"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    api.get("/admin/dashboard").then((res) => setStats(res.data));
    loadStudents();
  }, []);

  const toggleActive = async (student) => {
    setError("");
    setMessage("");
    setBusyId(student._id);
    try {
      const action = student.isActive ? "deactivate" : "activate";
      const res = await api.patch(`/admin/students/${student._id}/${action}`);
      setMessage(res.data.message);
      setStudents((prev) =>
        prev.map((s) => (s._id === student._id ? { ...s, isActive: !student.isActive } : s))
      );
    } catch (err) {
      setError(err.response?.data?.message || "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = (id) => setDeletingId(id);
  const cancelDelete = () => setDeletingId(null);

  const doDelete = async (id) => {
    setError("");
    setMessage("");
    try {
      const res = await api.delete(`/admin/students/${id}`);
      setMessage(res.data.message);
      setDeletingId(null);
      setStudents((prev) => prev.filter((s) => s._id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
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

  const allSelected = students.length > 0 && students.every((s) => selectedIds.has(s._id));

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? new Set() : new Set(students.map((s) => s._id)));
  };

  const clearSelection = () => setSelectedIds(new Set());

  // Applies freshly-generated passwords from the API response onto local state.
  const applyGeneratedPasswords = (credentials) => {
    const byId = new Map(credentials.map((c) => [c.id, c.generatedPassword]));
    setStudents((prev) =>
      prev.map((s) => (byId.has(s._id) ? { ...s, generatedPassword: byId.get(s._id) } : s))
    );
  };

  const regeneratePassword = async (student) => {
    setError("");
    setMessage("");
    setRegeneratingId(student._id);
    try {
      const res = await api.post("/admin/students/generate-passwords", { ids: [student._id] });
      applyGeneratedPasswords(res.data.credentials);
      setMessage(`New password for ${student.rollNumber || student.name}: ${res.data.credentials[0].generatedPassword}`);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to generate password");
    } finally {
      setRegeneratingId(null);
    }
  };

  const generateForSelected = async () => {
    setError("");
    setMessage("");
    setGenerating(true);
    try {
      const res = await api.post("/admin/students/generate-passwords", { ids: Array.from(selectedIds) });
      applyGeneratedPasswords(res.data.credentials);
      setMessage(res.data.message);
      setConfirmGenerateSelected(false);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to generate passwords");
    } finally {
      setGenerating(false);
    }
  };

  const generateForAll = async () => {
    setError("");
    setMessage("");
    setGenerating(true);
    try {
      const res = await api.post("/admin/students/generate-passwords", { all: true });
      applyGeneratedPasswords(res.data.credentials);
      setMessage(res.data.message);
      setConfirmGenerateAll(false);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to generate passwords");
    } finally {
      setGenerating(false);
    }
  };

  const doBulkDelete = async () => {
    setError("");
    setMessage("");
    setBulkDeleting(true);
    try {
      const res = await api.delete("/admin/students-bulk", { data: { ids: Array.from(selectedIds) } });
      setMessage(res.data.message);
      setConfirmBulkDelete(false);
      setStudents((prev) => prev.filter((s) => !selectedIds.has(s._id)));
      setSelectedIds(new Set());
    } catch (err) {
      setError(err.response?.data?.message || "Bulk delete failed");
    } finally {
      setBulkDeleting(false);
    }
  };

  const downloadCredentials = async (format) => {
    const idsParam = selectedIds.size > 0 ? `?ids=${Array.from(selectedIds).join(",")}` : "";
    const res = await api.get(`/admin/students/credentials/export.${format}${idsParam}`, {
      responseType: "blob",
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = `student_credentials.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="page-container">
      <h2>Admin Dashboard</h2>

      {stats && (
        <div className="stats-row">
          <div className="stat-card">
            <span className="stat-value">{stats.studentCount}</span>
            <span className="stat-label">Students</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{stats.testCount}</span>
            <span className="stat-label">Tests Taken</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{stats.averageScore}</span>
            <span className="stat-label">Average Score</span>
          </div>
        </div>
      )}

      {message && <div className="info-banner">{message}</div>}
      {error && <div className="error-banner">{error}</div>}

      <h3>Registered Students</h3>

      <div className="manage-toolbar">
        <div className="toolbar-actions">
          {confirmGenerateAll ? (
            <span className="delete-confirm">
              Generate a new password for EVERY student? This overwrites any existing passwords.
              <button className="danger-btn" disabled={generating} onClick={generateForAll}>
                {generating ? "Generating..." : "Yes, Generate for All"}
              </button>
              <button className="cancel-btn" onClick={() => setConfirmGenerateAll(false)}>Cancel</button>
            </span>
          ) : (
            <button className="secondary-btn" onClick={() => setConfirmGenerateAll(true)}>
              Generate Password for All Students
            </button>
          )}
        </div>
        <div className="toolbar-actions">
          <button className="secondary-btn" onClick={() => downloadCredentials("pdf")}>
            Download PDF{selectedIds.size > 0 ? ` (${selectedIds.size} selected)` : " (All)"}
          </button>
          <button className="secondary-btn" onClick={() => downloadCredentials("xlsx")}>
            Download Excel{selectedIds.size > 0 ? ` (${selectedIds.size} selected)` : " (All)"}
          </button>
        </div>
      </div>

      {students.length > 0 && (
        <div className="select-toolbar">
          <label className="select-all-label">
            <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} />
            Select all students
          </label>

          {selectedIds.size > 0 && (
            <>
              <span className="muted">{selectedIds.size} selected</span>

              {confirmGenerateSelected ? (
                <span className="delete-confirm">
                  Generate new passwords for {selectedIds.size} selected student(s)?
                  <button className="danger-btn" disabled={generating} onClick={generateForSelected}>
                    {generating ? "Generating..." : "Yes, Generate"}
                  </button>
                  <button className="cancel-btn" onClick={() => setConfirmGenerateSelected(false)}>Cancel</button>
                </span>
              ) : (
                <button className="secondary-btn small-btn" onClick={() => setConfirmGenerateSelected(true)}>
                  Generate Password for Selected
                </button>
              )}

              {confirmBulkDelete ? (
                <span className="delete-confirm">
                  Delete {selectedIds.size} selected student(s) and all their test results?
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
        <table className="data-table">
          <thead>
            <tr>
              <th></th>
              <th>Name</th>
              <th>Roll Number</th>
              <th>Standard</th>
              <th>Section</th>
              <th>Password</th>
              <th>Email</th>
              <th>Mobile</th>
              <th>Status</th>
              <th>Online</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s._id} className={selectedIds.has(s._id) ? "selected-row" : ""}>
                <td>
                  <input
                    type="checkbox"
                    className="row-checkbox"
                    checked={selectedIds.has(s._id)}
                    onChange={() => toggleSelect(s._id)}
                  />
                </td>
                <td>{s.name}</td>
                <td>{s.rollNumber || "-"}</td>
                <td>{s.standard || "-"}</td>
                <td>{s.section || "-"}</td>
                <td>{s.generatedPassword || "-"}</td>
                <td>{s.email || "-"}</td>
                <td>{s.mobile || "-"}</td>
                <td>
                  <span className={s.isActive ? "badge-passed" : "badge-reappear"}>
                    {s.isActive ? "Active" : "Deactivated"}
                  </span>
                </td>
                <td>{s.isOnline ? "Yes" : "No"}</td>
                <td>
                  {deletingId === s._id ? (
                    <div className="delete-confirm">
                      Delete permanently?
                      <button className="danger-btn" onClick={() => doDelete(s._id)}>Yes</button>
                      <button className="cancel-btn" onClick={cancelDelete}>Cancel</button>
                    </div>
                  ) : (
                    <div className="row-actions">
                      <button
                        className={s.isActive ? "secondary-btn small-btn" : "save-btn small-btn"}
                        disabled={busyId === s._id}
                        onClick={() => toggleActive(s)}
                      >
                        {busyId === s._id ? "..." : s.isActive ? "Deactivate" : "Activate"}
                      </button>
                      {s.rollNumber && (
                        <button
                          className="secondary-btn small-btn"
                          disabled={regeneratingId === s._id}
                          onClick={() => regeneratePassword(s)}
                        >
                          {regeneratingId === s._id ? "..." : "New Password"}
                        </button>
                      )}
                      <button className="danger-btn small-btn" onClick={() => confirmDelete(s._id)}>
                        Delete
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr>
                <td colSpan={11}>No students registered yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default AdminDashboard;
