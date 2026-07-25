import { useState } from "react";
import api from "../api/axios";

const AdminBulkUsers = () => {
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [credentials, setCredentials] = useState([]);

  const downloadTemplate = async () => {
    const res = await api.get("/admin/students/template", { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bulk_user_upload_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a .xlsx or .csv file");
      return;
    }
    setError("");
    setMessage("");
    setCredentials([]);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post("/admin/students/bulk-upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setMessage(res.data.message);
      setCredentials(res.data.credentials || []);
      setFile(null);
      e.target.reset();
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="page-container">
      <h2>Bulk Upload Students</h2>
      <p className="muted">
        Upload students in bulk using the required template. Columns: <strong>name</strong>,{" "}
        <strong>rollNumber</strong>, <strong>standard</strong>, <strong>section</strong> (optional),{" "}
        <strong>dateOfBirth</strong>, <strong>password</strong> (optional - a 4-digit number; leave
        blank and generate it later from the Dashboard), <strong>email</strong> and{" "}
        <strong>mobile</strong> (both optional - not required for student login). Students then sign
        in at <strong>Sign In with Roll Number</strong> using their roll number plus either their date
        of birth or their password, whichever is set.
      </p>

      <button className="secondary-btn" onClick={downloadTemplate}>
        Download CSV Template
      </button>

      <form className="upload-form" onSubmit={handleUpload}>
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={(e) => setFile(e.target.files[0])}
        />
        <button type="submit" disabled={uploading}>
          {uploading ? "Uploading..." : "Upload"}
        </button>
      </form>

      {message && <div className="info-banner">{message}</div>}
      {error && <div className="error-banner">{error}</div>}

      {credentials.length > 0 && (
        <>
          <h3>Created Students</h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Roll Number</th>
                <th>Standard</th>
                <th>Section</th>
                <th>Date of Birth</th>
                <th>Password</th>
              </tr>
            </thead>
            <tbody>
              {credentials.map((c) => (
                <tr key={c.rollNumber}>
                  <td>{c.name}</td>
                  <td>{c.rollNumber}</td>
                  <td>{c.standard}</td>
                  <td>{c.section || "-"}</td>
                  <td>{c.dateOfBirth}</td>
                  <td>{c.generatedPassword || "Not set - generate from Dashboard"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
};

export default AdminBulkUsers;
