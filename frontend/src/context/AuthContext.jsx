import { createContext, useContext, useEffect, useState, useCallback } from "react";
import api from "../api/axios";
import activeTestSession from "../utils/activeTestSession";
import { exitFullscreen } from "../utils/fullscreenHelpers";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("user");
    return stored ? JSON.parse(stored) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get("/auth/me")
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem("user", JSON.stringify(res.data.user));
      })
      .catch(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = (token, userData) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
  };

  // If this page is running inside the desktop-kiosk Electron shell,
  // window.kioskAPI is exposed by its preload script - tell it whenever
  // verified auth state changes, so its native keyboard blocking (which
  // operates below the DOM and can't see React state directly) only engages
  // after a real, confirmed login, and releases immediately on logout. Scoped
  // to students only, same as the web app's own lockdown - admins get full
  // keyboard access even inside the kiosk shell. This is a no-op in a regular
  // browser tab, where window.kioskAPI doesn't exist.
  useEffect(() => {
    window.kioskAPI?.setAuthenticated(!loading && !!user && user.role === "student");
  }, [user, loading]);

  const logout = useCallback(async (reason) => {
    // If a test is currently in progress, submit the student's currently-attended
    // answers first, so an automatic idle/session logout doesn't lose their work.
    // The token is still in localStorage at this point, so the save request is authorized.
    if (activeTestSession.current) {
      try {
        await activeTestSession.current();
      } catch {
        // Even if saving fails (e.g. network issue), still proceed with logout below.
      }
    }

    try {
      await api.post("/auth/logout");
    } catch {
      // ignore network errors on logout
    }
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    // Explicit, synchronous call rather than relying on the fullscreen-lock
    // hook's effect cleanup - window.location.href below fires immediately and
    // may navigate away before React gets a chance to re-render and run it.
    exitFullscreen();
    if (reason === "idle") {
      window.location.href = "/signin?idle=1";
    } else {
      window.location.href = "/signin";
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
