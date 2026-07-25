import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import PasswordInput from "../components/PasswordInput";

const initialForm = {
  name: "",
  email: "",
  mobile: "",
  password: "",
  school: "",
  state: "",
  district: "",
};

const Signup = () => {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const validate = () => {
    for (const [key, value] of Object.entries(form)) {
      if (!value || !String(value).trim()) {
        return `${key} is required`;
      }
    }
    if (form.password.length < 8) return "Password must be at least 8 characters";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return "Enter a valid email address";
    if (!/^\d{10}$/.test(form.mobile)) return "Enter a valid 10-digit mobile number";
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/signup", form);
      login(res.data.token, res.data.user);
      navigate("/subjects");
    } catch (err) {
      setError(err.response?.data?.message || "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <div className="auth-visual">
          <span className="auth-visual-badge">Online Test Management System</span>
          <h1>Start your journey</h1>
          <p>Create your student account in a minute and get access to every subject, chapter, and practice test.</p>
          <ul className="auth-feature-list">
            <li><span className="auth-feature-icon">✓</span> Fresh, shuffled questions every attempt</li>
            <li><span className="auth-feature-icon">✓</span> Clear pass/reappear feedback per chapter</li>
            <li><span className="auth-feature-icon">✓</span> Unlock full-subject tests as you progress</li>
          </ul>
        </div>

        <form className="auth-card" onSubmit={handleSubmit}>
          <h2>Student Signup</h2>
          {error && <div className="error-banner">{error}</div>}

          <label>Student Name</label>
          <input name="name" value={form.name} onChange={handleChange} placeholder="Full name" />

          <label>Student Email</label>
          <input name="email" type="email" value={form.email} onChange={handleChange} placeholder="you@example.com" />

          <label>Mobile</label>
          <input name="mobile" value={form.mobile} onChange={handleChange} placeholder="10-digit mobile number" />

          <label>Password (Min 8 characters)</label>
          <PasswordInput name="password" value={form.password} onChange={handleChange} placeholder="********" />

          <label>School</label>
          <input name="school" value={form.school} onChange={handleChange} placeholder="School name" />

          <label>State</label>
          <input name="state" value={form.state} onChange={handleChange} placeholder="State" />

          <label>District</label>
          <input name="district" value={form.district} onChange={handleChange} placeholder="District" />

          <button type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Sign Up"}
          </button>

          <p className="auth-switch">
            Already have an account? <Link to="/signin">Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
};

export default Signup;
