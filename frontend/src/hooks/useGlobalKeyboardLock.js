import { useEffect } from "react";

// Blocks every keyboard interaction (typing, shortcuts, Tab, Enter, Esc, etc.)
// across the entire app for as long as `active` is true. Meant to be driven by
// authentication state: active once a user is signed in, and switched off the
// instant they log out, restoring completely normal keyboard behavior.
export const useGlobalKeyboardLock = (active) => {
  useEffect(() => {
    if (!active) return undefined;

    const blockKeys = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };

    // Capture phase so this runs before any input/button on the page sees the event.
    document.addEventListener("keydown", blockKeys, true);
    document.addEventListener("keyup", blockKeys, true);
    document.addEventListener("keypress", blockKeys, true);

    return () => {
      document.removeEventListener("keydown", blockKeys, true);
      document.removeEventListener("keyup", blockKeys, true);
      document.removeEventListener("keypress", blockKeys, true);
    };
  }, [active]);
};
