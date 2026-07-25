import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const ProtectedRoute = ({ children, adminOnly = false }) => {
  const { user, loading } = useAuth();

  if (loading) return <div className="page-loading">Loading...</div>;
  if (!user) return <Navigate to="/signin" replace />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/subjects" replace />;

  return children;
};

export default ProtectedRoute;
