import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Navbar = () => {
  const { user, logout } = useAuth();

  if (!user) return null;

  return (
    <nav className="navbar">
      <div className="navbar-left">
        <Link to={user.role === "admin" ? "/admin" : "/subjects"} className="brand">
          Online Test Management System
        </Link>
      </div>
      <div className="navbar-right">
        <span className="welcome-text">Hi, {user.name}</span>
        {user.role === "admin" && (
          <>
            <Link to="/admin" className="nav-link">Dashboard</Link>
            <Link to="/admin/upload" className="nav-link">Upload Questions</Link>
            <Link to="/admin/questions" className="nav-link">Manage Questions</Link>
            <Link to="/admin/bulk-users" className="nav-link">Bulk Upload Students</Link>
            <Link to="/admin/reports" className="nav-link">Reports</Link>
            <Link to="/admin/settings" className="nav-link">Settings</Link>
          </>
        )}
        {user.role === "student" && (
          <>
            <Link to="/subjects" className="nav-link">Subjects</Link>
            <Link to="/my-results" className="nav-link">My Results</Link>
          </>
        )}
        <button className="logout-btn" onClick={() => logout("manual")}>
          Logout
        </button>
      </div>
    </nav>
  );
};

export default Navbar;
