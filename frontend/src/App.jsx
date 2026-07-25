import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { useIdleTimeout } from "./hooks/useIdleTimeout";
import { useGlobalKeyboardLock } from "./hooks/useGlobalKeyboardLock";
import { useGlobalFullscreenLock } from "./hooks/useGlobalFullscreenLock";
import { detectBrowser } from "./utils/browserDetect";
import BrowserWarning from "./components/BrowserWarning";
import ProtectedRoute from "./components/ProtectedRoute";
import Navbar from "./components/Navbar";

import Signup from "./pages/Signup";
import Signin from "./pages/Signin";
import RollNumberSignin from "./pages/RollNumberSignin";
import SubjectSelection from "./pages/SubjectSelection";
import TestPage from "./pages/TestPage";
import ResultPage from "./pages/ResultPage";
import MyResults from "./pages/MyResults";
import AdminDashboard from "./pages/AdminDashboard";
import AdminUpload from "./pages/AdminUpload";
import AdminQuestions from "./pages/AdminQuestions";
import AdminReports from "./pages/AdminReports";
import AdminSettings from "./pages/AdminSettings";
import AdminBulkUsers from "./pages/AdminBulkUsers";

const AppShell = () => {
  useIdleTimeout(); // enforces 15-minute idle auto logout across the whole app
  const { user, loading } = useAuth();
  // Only lock once auth has actually been verified (not the optimistic value read
  // from localStorage before /auth/me confirms it) - otherwise a stale or
  // still-verifying session can lock the keyboard on the sign-in page itself,
  // before anyone has actually logged in. Scoped to students only - admins need
  // full keyboard/mouse/fullscreen freedom to manage questions, users, and
  // reports, so the lockdown never applies to an admin session.
  const isLockedDownSession = !loading && !!user && user.role === "student";
  useGlobalKeyboardLock(isLockedDownSession);
  // Fullscreen now follows the whole student login session, not just
  // test-taking - it engages the moment login is confirmed and only releases
  // on logout, persisting across every page in between.
  const { fullscreenLost, resumeFullscreen } = useGlobalFullscreenLock(isLockedDownSession);

  return (
    <>
      {fullscreenLost && (
        <div className="lockdown-overlay">
          <div className="lockdown-overlay-card">
            <h3>Fullscreen Exited</h3>
            <p>
              This session must stay in fullscreen mode until you log out. Click below to
              re-enter fullscreen and continue where you left off.
            </p>
            <button onClick={resumeFullscreen}>Resume Fullscreen</button>
          </div>
        </div>
      )}

      <Navbar />
      <Routes>
        <Route path="/signup" element={<Signup />} />
        <Route path="/signin" element={<Signin />} />
        <Route path="/roll-signin" element={<RollNumberSignin />} />

        <Route
          path="/subjects"
          element={
            <ProtectedRoute>
              <SubjectSelection />
            </ProtectedRoute>
          }
        />
        <Route
          path="/test"
          element={
            <ProtectedRoute>
              <TestPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/result/:id"
          element={
            <ProtectedRoute>
              <ResultPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-results"
          element={
            <ProtectedRoute>
              <MyResults />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/upload"
          element={
            <ProtectedRoute adminOnly>
              <AdminUpload />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/questions"
          element={
            <ProtectedRoute adminOnly>
              <AdminQuestions />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/reports"
          element={
            <ProtectedRoute adminOnly>
              <AdminReports />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/settings"
          element={
            <ProtectedRoute adminOnly>
              <AdminSettings />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/bulk-users"
          element={
            <ProtectedRoute adminOnly>
              <AdminBulkUsers />
            </ProtectedRoute>
          }
        />

        <Route
          path="/"
          element={<Navigate to={user ? (user.role === "admin" ? "/admin" : "/subjects") : "/signin"} replace />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
};

const App = () => {
  const { isChrome } = detectBrowser();

  if (!isChrome) {
    return <BrowserWarning />;
  }

  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
};

export default App;
