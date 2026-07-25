import { useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import PasswordInput from "../components/PasswordInput";

const Signin = () => {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();
  const [params] = useSearchParams();
  const idleLogout = params.get("idle") === "1";
  const deactivated = params.get("deactivated") === "1";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!identifier || !password) {
      setError("Both fields are required");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/signin", { identifier, password });
      login(res.data.token, res.data.user);
      navigate(res.data.user.role === "admin" ? "/admin" : "/subjects");
    } catch (err) {
      setError(err.response?.data?.message || "Signin failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <div className="auth-visual">
          <span className="auth-visual-badge">Online Test Management System</span>
          <h1>Welcome back</h1>
          <p>Sign in to pick up right where you left off - your subjects, chapters, and results are waiting.</p>
          <ul className="auth-feature-list">
            <li><span className="auth-feature-icon">✓</span> Instant, question-wise results</li>
            <li><span className="auth-feature-icon">✓</span> Track progress across every chapter</li>
            <li><span className="auth-feature-icon">✓</span> Download your report as a PDF</li>
          </ul>
        </div>

        <form className="auth-card" onSubmit={handleSubmit}>
          <h2>Sign In</h2>
          {idleLogout && (
            <div className="info-banner">You were logged out automatically after 15 minutes of inactivity.</div>
          )}
          {deactivated && (
            <div className="error-banner">Your account has been deactivated by the admin. Please contact support.</div>
          )}
          {error && <div className="error-banner">{error}</div>}

          <label>Mobile / Email</label>
          <input
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Mobile number or email"
          />

          <label>Password</label>
          <PasswordInput
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="********"
          />

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>

          <p className="auth-switch">
            New student? <Link to="/signup">Create an account</Link>
          </p>
          <p className="auth-switch">
            Have a roll number instead? <Link to="/roll-signin">Sign in with Roll Number</Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default Signin;
