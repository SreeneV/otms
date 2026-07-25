import { useEffect, useState, useCallback } from "react";
import {
  getFullscreenElement,
  requestFullscreen,
  exitFullscreen,
  lockReservedKeys,
} from "../utils/fullscreenHelpers";

// Keeps the whole app in fullscreen for as long as `active` is true - meant to
// be driven by login state (active once signed in, released on logout), so
// fullscreen persists across every page (subjects, tests, results, admin
// screens) rather than turning on and off per page. If fullscreen is exited
// (Escape, Alt+Tab, etc. - see useTestLockdown.js for why that can never be
// fully prevented), `fullscreenLost` flips true so the app can show a
// "click to resume" prompt, and flips back once fullscreen is restored.
export const useGlobalFullscreenLock = (active) => {
  const [fullscreenLost, setFullscreenLost] = useState(false);

  useEffect(() => {
    if (!active) return undefined;

    requestFullscreen(document.documentElement).then(() => {
      if (getFullscreenElement()) lockReservedKeys();
    });

    const handleFullscreenChange = () => {
      const stillFullscreen = !!getFullscreenElement();
      if (stillFullscreen) {
        setFullscreenLost(false);
        return;
      }
      // Try a silent, immediate re-request in case the browser allows it; if
      // rejected (the common case, since a fresh user gesture is normally
      // required), fall back to flagging fullscreenLost so the UI can show a
      // clear "Resume Fullscreen" prompt.
      requestFullscreen(document.documentElement).then(() => {
        const success = !!getFullscreenElement();
        setFullscreenLost(!success);
        if (success) lockReservedKeys();
      });
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("msfullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("msfullscreenchange", handleFullscreenChange);
      exitFullscreen(); // logging out (active -> false) restores a normal windowed view
      setFullscreenLost(false);
    };
  }, [active]);

  const resumeFullscreen = useCallback(() => {
    requestFullscreen(document.documentElement).then(() => {
      const success = !!getFullscreenElement();
      setFullscreenLost(!success);
      if (success) lockReservedKeys();
    });
  }, []);

  return { fullscreenLost, resumeFullscreen };
};
