import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";

const MyResults = () => {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/tests/my-results")
      .then((res) => setResults(res.data.results))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="page-container">Loading...</div>;

  return (
    <div className="page-container">
      <h2>My Results</h2>
      {results.length === 0 ? (
        <p>No tests attempted yet.</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Chapter</th>
              <th>Type</th>
              <th>Score</th>
              <th>Status</th>
              <th>Date</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => (
              <tr key={r._id}>
                <td>{r.subject}</td>
                <td>{r.chapter}</td>
                <td>{r.testType === "full_subject" ? "Full Subject" : "Chapter"}</td>
                <td>{r.score} / {r.totalQuestions}</td>
                <td>
                  <span className={r.status === "passed" ? "badge-passed" : "badge-reappear"}>
                    {r.status === "passed" ? "Passed" : "Reappear"}
                  </span>
                </td>
                <td>{new Date(r.createdAt).toLocaleString()}</td>
                <td><Link to={`/result/${r._id}`}>View</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default MyResults;
