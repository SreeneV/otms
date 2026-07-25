import { useEffect } from "react";

// Test-specific restrictions only, active while `active` is true (i.e. while a
// test is loaded on screen). Fullscreen and keyboard blocking are NOT handled
// here anymore - they're now driven by useGlobalFullscreenLock and
// useGlobalKeyboardLock for the whole login session (see App.jsx), so they
// persist across every page rather than turning on/off per test. This hook
// covers what's still specific to actually taking a test:
//  - restricts mouse input to the left button / primary touch tap only -
//    right-click, middle-click, and the context menu are all blocked, and the
//    same applies to the long-press context menu on touch devices
//  - adds a native "leave site?" confirmation on refresh/close attempts, since
//    key combinations like Ctrl/Cmd+R, F5, or Ctrl/Cmd+W are intercepted by the
//    browser before the page ever sees them, and so can't be blocked outright
export const useTestLockdown = (active) => {
  useEffect(() => {
    if (!active) return undefined;

    const blockContextMenu = (e) => {
      e.preventDefault();
    };

    const blockNonLeftClick = (e) => {
      // button 0 = left click / primary touch tap. Anything else (right-click,
      // middle-click) is blocked.
      if (e.button !== 0) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const blockAuxClick = (e) => {
      // Covers middle-click / right-click "auxclick" events some browsers fire separately.
      e.preventDefault();
    };

    const blockSelection = (e) => {
      e.preventDefault();
    };

    const warnBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };

    document.addEventListener("contextmenu", blockContextMenu, true);
    document.addEventListener("mousedown", blockNonLeftClick, true);
    document.addEventListener("auxclick", blockAuxClick, true);
    document.addEventListener("selectstart", blockSelection, true);
    window.addEventListener("beforeunload", warnBeforeUnload);

    return () => {
      document.removeEventListener("contextmenu", blockContextMenu, true);
      document.removeEventListener("mousedown", blockNonLeftClick, true);
      document.removeEventListener("auxclick", blockAuxClick, true);
      document.removeEventListener("selectstart", blockSelection, true);
      window.removeEventListener("beforeunload", warnBeforeUnload);
    };
  }, [active]);
};
