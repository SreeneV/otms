import { useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";

const IDLE_LIMIT_MS = 15 * 60 * 1000; // 15 minutes
const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"];

// Mounted once (in App) whenever a user is logged in. Resets a timer on any
// user activity; if no activity occurs within 15 minutes, the user is
// automatically logged out.
export const useIdleTimeout = () => {
  const { user, logout } = useAuth();
  const timerRef = useRef(null);

  useEffect(() => {
    if (!user) return undefined;

    const resetTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        logout("idle");
      }, IDLE_LIMIT_MS);
    };

    ACTIVITY_EVENTS.forEach((evt) => window.addEventListener(evt, resetTimer));
    resetTimer();

    return () => {
      ACTIVITY_EVENTS.forEach((evt) => window.removeEventListener(evt, resetTimer));
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [user, logout]);
};
