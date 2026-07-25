import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const RollNumberSignin = () => {
  const [rollNumber, setRollNumber] = useState("");
  const [method, setMethod] = useState("dob"); // "dob" | "code"
  const [dob, setDob] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rollNumber) {
      setError("Roll number is required");
      return;
    }
    const credential = method === "dob" ? dob : password;
    if (!credential) {
      setError(method === "dob" ? "Date of birth is required" : "Password is required");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/roll-signin", { rollNumber, method, credential });
      login(res.data.token, res.data.user);
      navigate(res.data.user.role === "admin" ? "/admin" : "/subjects");
    } catch (err) {
      setError(err.response?.data?.message || "Sign in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <div className="auth-visual">
          <span className="auth-visual-badge">Online Test Management System</span>
          <h1>Quick sign in</h1>
          <p>No email needed - just your roll number and either your date of birth or your password.</p>
          <ul className="auth-feature-list">
            <li><span className="auth-feature-icon">✓</span> Fast, simple sign in for younger students</li>
            <li><span className="auth-feature-icon">✓</span> Works with either credential your school set up</li>
            <li><span className="auth-feature-icon">✓</span> Same subjects, chapters, and results as usual</li>
          </ul>
        </div>

        <form className="auth-card" onSubmit={handleSubmit}>
          <h2>Sign In with Roll Number</h2>
          {error && <div className="error-banner">{error}</div>}

          <label>Roll Number</label>
          <input
            value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)}
            placeholder="e.g. R001"
          />

          <label>Sign in using</label>
          <div className="timer-options">
            <label className="timer-option">
              <input
                type="radio"
                name="method"
                value="dob"
                checked={method === "dob"}
                onChange={() => setMethod("dob")}
              />
              Date of Birth
            </label>
            <label className="timer-option">
              <input
                type="radio"
                name="method"
                value="code"
                checked={method === "code"}
                onChange={() => setMethod("code")}
              />
              Password (4-digit number)
            </label>
          </div>

          {method === "dob" ? (
            <>
              <label>Date of Birth</label>
              <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
            </>
          ) : (
            <>
              <label>Password</label>
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="e.g. 4821"
                inputMode="numeric"
                maxLength={4}
                style={{ letterSpacing: "2px" }}
              />
            </>
          )}

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>

          <p className="auth-switch">
            Have an email/mobile account instead? <Link to="/signin">Sign in here</Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default RollNumberSignin;
