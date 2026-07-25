import { useState } from "react";
import api from "../api/axios";

const AdminUpload = () => {
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  const downloadTemplate = async () => {
    const res = await api.get("/questions/template", { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = "question_upload_template.csv";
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
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post("/questions/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setMessage(res.data.message);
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
      <h2>Upload Questions</h2>
      <p className="muted">
        Upload questions in bulk using the required template. Columns: subject, chapter, questionText,
        optionA, optionB, optionC, optionD, correctOption (A/B/C/D), difficulty (optional).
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
    </div>
  );
};

export default AdminUpload;
